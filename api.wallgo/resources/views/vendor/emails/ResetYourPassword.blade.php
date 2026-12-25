@php
    $isAr = ($lang ?? 'en') === 'ar';
    $dir = $isAr ? 'rtl' : 'ltr';
@endphp
<!DOCTYPE html>
<html lang="{{ $isAr ? 'ar' : 'en' }}" dir="{{ $dir }}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <link rel="icon" type="image/webp" href="/logo.webp" />
    <title>{{ $isAr ? 'إعادة تعيين كلمة المرور - WallGo' : 'Reset Your Password - WallGo' }}</title>
    <style>
        body {
            margin: 0;
            padding: 0;
            width: 100%;
            background-color: #0d0f17;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
            color: #ffffff;
        }
        .email-wrapper {
            width: 100%;
            table-layout: fixed;
            background-color: #0d0f17;
        }
        .email-content {
            width: 100%;
            max-width: 600px;
            table-layout: fixed;
            margin: 0 auto;
            background: #111420;
            border: 1px solid #1e2235;
            border-radius: 24px;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
        }
        .email-card {
            padding: 40px;
        }
        .brand-title {
            font-size: 32px;
            font-weight: 800;
            letter-spacing: 1.5px;
            color: #7371FC;
            text-align: center;
            margin: 0 0 35px 0;
        }
        h1 {
            font-size: 22px;
            font-weight: 700;
            color: #ffffff;
            margin: 0 0 16px 0;
            text-align: center;
        }
        p {
            font-size: 15px;
            line-height: 1.6;
            color: #9ca3af;
            margin-bottom: 24px;
            text-align: center;
        }
        .button-container {
            text-align: center;
            margin: 35px 0;
        }
        .btn {
            background-color: #7371FC;
            color: #ffffff;
            text-decoration: none;
            padding: 14px 32px;
            border-radius: 12px;
            font-weight: 600;
            font-size: 15px;
            display: inline-block;
            box-shadow: 0 4px 15px rgba(115, 113, 252, 0.4);
        }
        .divider {
            border: 0;
            border-top: 1px solid #1f293d;
            margin: 30px 0;
        }
        .footer-text {
            font-size: 13px;
            color: #6b7280;
            text-align: center;
            line-height: 1.4;
        }
        .url {
            display: block;
            direction: ltr;
            text-align: center;
            word-break: break-all;
            overflow-wrap: anywhere;
            font-size: 12px;
            margin-top: 8px;
            color: #a855f7;
            text-decoration: none;
        }
        @media only screen and (max-width: 480px) {
            .email-card { padding: 24px 16px !important; }
            .brand-title { font-size: 26px !important; }
            h1 { font-size: 19px !important; }
            .btn { padding: 14px 20px !important; }
        }
    </style>
</head>
<body dir="{{ $dir }}">
    <table class="email-wrapper" role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
        <tr>
            <td align="center" style="padding: 20px 12px;">
                <table class="email-content" role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                    <tr>
                        <td class="email-card">
                            <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="table-layout: fixed;">
                                <tr>
                                    <td align="center">
                                        <div class="brand-title">WALLGO</div>
                                    </td>
                                </tr>

                                <tr>
                                    <td align="center">
                                        <h1>{{ $isAr ? 'إعادة تعيين كلمة المرور' : 'Reset Your Password' }}</h1>
                                        <p>
                                            {{ $isAr
                                                ? 'لقد تلقيت هذا البريد الإلكتروني لأننا توصلنا بطلب لإعادة تعيين كلمة المرور الخاصة بحسابك في WallGo. اضغط على الزر أدناه لاختيار كلمة مرور جديدة.'
                                                : 'You are receiving this email because we received a password reset request for your WallGo account. Click the button below to choose a new password.' }}
                                        </p>
                                    </td>
                                </tr>

                                <tr>
                                    <td align="center">
                                        <div class="button-container">
                                            <a href="{{ $uri }}" target="_blank" class="btn">
                                                @if ($isAr)
                                                    إعادة تعيين كلمة المرور &larr;
                                                @else
                                                    Reset Password &rarr;
                                                @endif
                                            </a>
                                        </div>
                                    </td>
                                </tr>

                                <tr>
                                    <td align="center">
                                        <p style="font-size: 13px; color: #6b7280; margin-bottom: 10px;">
                                            {{ $isAr
                                                ? 'إذا لم تطلب إعادة تعيين كلمة المرور، فلا داعي لاتخاذ أي إجراء. هذا الرابط صالح لمدة 60 دقيقة.'
                                                : 'If you did not request a password reset, no further action is required. This link will expire in 60 minutes.' }}
                                        </p>
                                    </td>
                                </tr>

                                <tr>
                                    <td>
                                        <hr class="divider">
                                    </td>
                                </tr>

                                <tr>
                                    <td align="center">
                                        <div class="footer-text">
                                            {{ $isAr
                                                ? 'إذا واجهتك مشكلة في الضغط على زر «إعادة تعيين كلمة المرور»، انسخ الرابط التالي والصقه في المتصفح:'
                                                : 'If you\'re having trouble clicking the "Reset Password" button, copy and paste the URL below into your web browser:' }}
                                            <a href="{{ $uri }}" target="_blank" class="url" dir="ltr">{{ $uri }}</a>
                                        </div>
                                        <div class="footer-text" style="margin-top: 25px;">
                                            {{ $isAr ? '© 2026 WallGo. جميع الحقوق محفوظة.' : '© 2026 WallGo. All rights reserved.' }}
                                        </div>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>