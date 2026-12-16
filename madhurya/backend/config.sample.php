<?php
// Copy this file to config.php and fill in your own values.
// Keep config.php out of version control.
return [
    'db_host' => 'localhost',
    'db_user' => 'madhurya_user',
    'db_pass' => 'change-me',
    'db_name' => 'madhurya',
    // Optional: where to email a copy of each enquiry or order. Leave empty to skip.
    'notify_email' => '',
    // The site's own address, used to refuse requests from other sites.
    'allowed_origin' => 'https://www.example.com',
    // Requests allowed per IP address per 10 minutes.
    'rate_limit' => 8,
];
