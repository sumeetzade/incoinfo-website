<?php
// Copy this file to config.php in the same folder ON THE SERVER and fill in real values.
// config.php is git-ignored: never commit it or put it in dist/ or docs/.
return [
    'smtp' => [
        'host' => 'smtp.example.com',      // your mail provider's SMTP host
        'port' => 587,                     // 587 with 'tls' (STARTTLS), or 465 with 'ssl'
        'secure' => 'tls',                 // 'tls', 'ssl' or '' (no encryption; local testing only)
        'username' => 'noreply@incoinfo.com',
        'password' => 'CHANGE-ME',
        'from_email' => 'noreply@incoinfo.com',
        'from_name' => 'incoinfo',
    ],
    // Who receives each verified sample-report lead. Several addresses: comma-separated.
    'sales_to' => 'sales@incoinfo.com',
    // Optional: extra allowed origins for the form (the site's own host is always allowed).
    'allowed_origins' => ['https://www.incoinfo.com', 'https://incoinfo.com'],
];
