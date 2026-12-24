<?php
// Minimal SMTP client: SSL (port 465) or STARTTLS (port 587), AUTH LOGIN, plain-text UTF-8 mail.
// Bodies are base64-encoded, so line length and dot-stuffing never matter.
declare(strict_types=1);

final class SmtpError extends RuntimeException {}

function smtp_send(array $smtp, string $to, string $subject, string $body, ?string $replyTo = null): void
{
    $host = (string) $smtp['host'];
    $port = (int) ($smtp['port'] ?? 587);
    $secure = strtolower((string) ($smtp['secure'] ?? 'tls')); // 'ssl', 'tls' or ''
    $timeout = (int) ($smtp['timeout'] ?? 15);
    $from = (string) $smtp['from_email'];
    $fromName = (string) ($smtp['from_name'] ?? 'incoinfo');

    $ctx = stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'peer_name' => $host]]);
    $remote = ($secure === 'ssl' ? 'ssl://' : 'tcp://') . $host . ':' . $port;
    $fp = @stream_socket_client($remote, $errno, $errstr, $timeout, STREAM_CLIENT_CONNECT, $ctx);
    if (!$fp) throw new SmtpError("Connect failed: $errstr ($errno)");
    stream_set_timeout($fp, $timeout);

    $read = function () use ($fp): array {
        $lines = '';
        while (($line = fgets($fp, 1024)) !== false) {
            $lines .= $line;
            if (strlen($line) < 4 || $line[3] === ' ') break; // last line of a multi-line reply
        }
        return [(int) substr($lines, 0, 3), $lines];
    };
    $cmd = function (?string $line, array $ok) use ($fp, $read): string {
        if ($line !== null) fwrite($fp, $line . "\r\n");
        [$code, $text] = $read();
        if (!in_array($code, $ok, true)) {
            $shown = $line === null ? '(greeting)' : (str_starts_with($line, 'AUTH') || strlen($line) > 60 ? '(auth)' : $line);
            throw new SmtpError("SMTP $shown -> " . trim($text));
        }
        return $text;
    };

    try {
        $helo = preg_replace('/[^A-Za-z0-9.\-]/', '', (string) ($_SERVER['SERVER_NAME'] ?? 'localhost')) ?: 'localhost';
        $cmd(null, [220]);
        $cmd("EHLO $helo", [250]);
        if ($secure === 'tls') {
            $cmd('STARTTLS', [220]);
            if (!stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT)) {
                throw new SmtpError('STARTTLS negotiation failed');
            }
            $cmd("EHLO $helo", [250]);
        }
        if (!empty($smtp['username'])) {
            $cmd('AUTH LOGIN', [334]);
            $cmd(base64_encode((string) $smtp['username']), [334]);
            $cmd(base64_encode((string) $smtp['password']), [235]);
        }
        $cmd("MAIL FROM:<$from>", [250]);
        foreach (array_map('trim', explode(',', $to)) as $rcpt) {
            if ($rcpt !== '') $cmd("RCPT TO:<$rcpt>", [250, 251]);
        }
        $cmd('DATA', [354]);

        $enc = fn (string $s) => '=?UTF-8?B?' . base64_encode($s) . '?=';
        $domain = substr(strrchr($from, '@') ?: '@localhost', 1);
        $headers = [
            'Date: ' . date(DATE_RFC2822),
            'From: ' . $enc($fromName) . " <$from>",
            "To: $to",
            'Subject: ' . $enc($subject),
            'Message-ID: <' . bin2hex(random_bytes(12)) . "@$domain>",
            'MIME-Version: 1.0',
            'Content-Type: text/plain; charset=UTF-8',
            'Content-Transfer-Encoding: base64',
        ];
        if ($replyTo) $headers[] = "Reply-To: $replyTo";
        $msg = implode("\r\n", $headers) . "\r\n\r\n" . rtrim(chunk_split(base64_encode($body), 76, "\r\n")) . "\r\n.";
        $cmd($msg, [250]);
        $cmd('QUIT', [221, 250]);
    } finally {
        fclose($fp);
    }
}
