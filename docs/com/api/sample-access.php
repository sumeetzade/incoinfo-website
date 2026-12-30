<?php
// Sample-report access: email OTP, then the lead is emailed to sales.
// POST JSON {step:'send', name, company, email, mobile, report, website(honeypot)}
//      JSON {step:'verify', code}
// Replies JSON {ok:true} or {error:'…'} with an HTTP status.
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

const OTP_TTL = 600;        // code valid for 10 minutes
const OTP_TRIES = 5;        // wrong attempts allowed per code
const RESEND_GAP = 60;      // seconds between codes
const SESSION_SENDS = 5;    // codes per browser session
const IP_SENDS_HOUR = 10;   // codes per IP address per hour

function reply(int $status, array $data): never
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function clean(mixed $v, int $max): string
{
    $s = trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', (string) $v) ?? '');
    return mb_substr($s, 0, $max);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') reply(405, ['error' => 'Method not allowed.']);

$configFile = __DIR__ . '/config.php';
if (!is_file($configFile)) reply(500, ['error' => 'The form is not set up yet. Please email support@incoinfo.com.']);
$cfg = require $configFile;
require __DIR__ . '/lib/smtp.php';

// Only accept posts from this site.
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '') {
    $self = (isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off' ? 'https://' : 'http://') . ($_SERVER['HTTP_HOST'] ?? '');
    $allowed = array_merge([$self], $cfg['allowed_origins'] ?? []);
    if (!in_array(rtrim($origin, '/'), $allowed, true)) reply(403, ['error' => 'Request not allowed.']);
}

$https = isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
session_name('incoinfo_sample');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Lax']);
session_start();

$in = json_decode((string) file_get_contents('php://input'), true);
if (!is_array($in)) $in = $_POST;
$step = $in['step'] ?? '';

if ($step === 'send') {
    // Bots fill the hidden field; pretend it worked.
    if (!empty($in['website'])) reply(200, ['ok' => true]);

    $lead = [
        'name' => clean($in['name'] ?? '', 100),
        'company' => clean($in['company'] ?? '', 150),
        'email' => strtolower(clean($in['email'] ?? '', 254)),
        'mobile' => clean($in['mobile'] ?? '', 25),
        'report' => clean($in['report'] ?? '', 200),
    ];
    $errors = [];
    if (mb_strlen($lead['name']) < 2) $errors['name'] = 'Enter your name.';
    if (mb_strlen($lead['company']) < 2) $errors['company'] = 'Enter your company name.';
    if (!filter_var($lead['email'], FILTER_VALIDATE_EMAIL)) $errors['email'] = 'Enter a valid email address.';
    $digits = preg_replace('/[\s\-().]/', '', $lead['mobile']);
    if (!preg_match('/^\+?[0-9]{7,15}$/', $digits)) $errors['mobile'] = 'Enter a valid mobile number.';
    if ($errors) reply(422, ['error' => 'Please check the highlighted fields.', 'fields' => $errors]);

    $now = time();
    $last = $_SESSION['last_sent'] ?? 0;
    if ($now - $last < RESEND_GAP) reply(429, ['error' => 'Please wait a moment before asking for another code.', 'retry_after' => RESEND_GAP - ($now - $last)]);
    if (($_SESSION['sends'] ?? 0) >= SESSION_SENDS) reply(429, ['error' => 'Too many codes requested. Please try again later.']);

    // Per-IP limit, kept in the system temp folder.
    $ipFile = sys_get_temp_dir() . '/incoinfo-otp-' . hash('sha256', $_SERVER['REMOTE_ADDR'] ?? '') . '.json';
    $hits = array_filter(json_decode((string) @file_get_contents($ipFile), true) ?: [], fn ($t) => $t > $now - 3600);
    if (count($hits) >= IP_SENDS_HOUR) reply(429, ['error' => 'Too many codes requested. Please try again later.']);

    $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    $body = "Your incoinfo verification code is: $code\n\n"
        . "Enter it on the website to open the sample report. The code expires in 10 minutes.\n\n"
        . "If you didn't ask for this code, you can ignore this email.\n\n— incoinfo\n";
    try {
        smtp_send($cfg['smtp'], $lead['email'], "Your incoinfo verification code: $code", $body);
    } catch (Throwable $e) {
        error_log('[sample-access] OTP mail failed: ' . $e->getMessage());
        reply(502, ['error' => "We couldn't send the code. Please check the email address or try again shortly."]);
    }

    $hits[] = $now;
    @file_put_contents($ipFile, json_encode(array_values($hits)), LOCK_EX);
    $_SESSION['otp'] = ['hash' => password_hash($code, PASSWORD_DEFAULT), 'exp' => $now + OTP_TTL, 'tries' => 0, 'lead' => $lead];
    $_SESSION['last_sent'] = $now;
    $_SESSION['sends'] = ($_SESSION['sends'] ?? 0) + 1;
    reply(200, ['ok' => true, 'resend_after' => RESEND_GAP]);
}

if ($step === 'verify') {
    $code = preg_replace('/\D/', '', (string) ($in['code'] ?? ''));
    $otp = $_SESSION['otp'] ?? null;
    if (!$otp) reply(410, ['error' => 'Please request a new code.']);
    if (time() > $otp['exp']) { unset($_SESSION['otp']); reply(410, ['error' => 'This code has expired. Please request a new one.']); }
    if (strlen($code) !== 6) reply(422, ['error' => 'Enter the 6-digit code.']);

    $_SESSION['otp']['tries'] = ++$otp['tries'];
    if (!password_verify($code, $otp['hash'])) {
        $left = OTP_TRIES - $otp['tries'];
        if ($left <= 0) { unset($_SESSION['otp']); reply(429, ['error' => 'Too many wrong attempts. Please request a new code.']); }
        reply(400, ['error' => "That code isn't right. $left " . ($left === 1 ? 'try' : 'tries') . ' left.']);
    }

    $lead = $otp['lead'];
    unset($_SESSION['otp']);
    $_SESSION['verified'] = time();

    $body = "A visitor verified their email to view a sample report.\n\n"
        . "Name:     {$lead['name']}\n"
        . "Company:  {$lead['company']}\n"
        . "Email:    {$lead['email']} (verified)\n"
        . "Mobile:   {$lead['mobile']}\n"
        . 'Report:   ' . ($lead['report'] ?: '-') . "\n"
        . 'Time:     ' . date('Y-m-d H:i:s T') . "\n"
        . 'IP:       ' . ($_SERVER['REMOTE_ADDR'] ?? '-') . "\n";
    try {
        smtp_send($cfg['smtp'], (string) $cfg['sales_to'], "Sample report lead: {$lead['name']}, {$lead['company']}", $body, $lead['email']);
    } catch (Throwable $e) {
        // Don't block the visitor; keep the lead in the server log so it isn't lost.
        error_log('[sample-access] Lead mail failed: ' . $e->getMessage() . ' | ' . json_encode($lead, JSON_UNESCAPED_UNICODE));
    }
    reply(200, ['ok' => true]);
}

reply(400, ['error' => 'Unknown request.']);
