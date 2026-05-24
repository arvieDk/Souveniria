<?php
session_start();
// Souveniria System Access Gateway
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Souveniria – System Access Gateway</title>
    <link href="https://fonts.googleapis.com/css2?family=Caveat:wght@400;700&family=Cormorant+Garamond:ital,wght@1,300;1,400&family=Montserrat:wght@300;400;600;700&family=Playfair+Display:wght@700&display=swap" rel="stylesheet">
    <style>
        :root {
            --cream: #f0ead6;
            --warm: #e8dfc4;
            --sand: #d4c9a8;
            --olive: #8b7d4e;
            --dark-olive: #5a4f2f;
            --accent: #c17f6b;
            --text-dark: #2c2416;
            --text-mid: #5a4f3a;
            --white: #faf8f2;
            --border: #c9bfa0;
            --shadow: 0 10px 40px rgba(90, 79, 47, 0.08);
            --transition: all 0.4s cubic-bezier(0.165, 0.84, 0.44, 1);
        }

        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { 
            font-family: 'Montserrat', sans-serif; 
            background-color: var(--cream); 
            background-image: radial-gradient(circle at 50% 50%, #f7f2e4 0%, var(--cream) 100%);
            color: var(--text-dark); 
            display: flex; 
            align-items: center; 
            justify-content: center; 
            min-height: 100vh; 
            overflow-x: hidden; 
        }

        .gateway-wrapper { max-width: 1000px; width: 100%; padding: 40px 24px; text-align: center; }

        header { margin-bottom: 70px; animation: fadeInDown 0.8s ease; }
        .logo-box { display: inline-block; text-decoration: none; margin-bottom: 12px; }
        .logo-box h1 { font-family: 'Caveat', cursive; font-size: 56px; font-weight: 700; color: var(--dark-olive); margin-bottom: 0; line-height: 0.9; }
        .logo-box span { display: block; font-family: 'Cormorant Garamond', serif; font-size: 14px; font-weight: 300; letter-spacing: 3px; color: var(--olive); text-transform: uppercase; font-style: normal; }
        header p { text-transform: uppercase; letter-spacing: 5px; font-size: 10px; font-weight: 700; color: var(--text-mid); margin-top: 20px; opacity: 0.7; }

        .card-container { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 20px; }

        .card { 
            background: var(--white); 
            padding: 60px 45px; 
            border-radius: 4px; 
            box-shadow: var(--shadow); 
            transition: var(--transition); 
            display: flex; 
            flex-direction: column; 
            align-items: center; 
            border: 1px solid var(--border);
            position: relative;
            overflow: hidden;
            animation: fadeInUp 0.8s ease forwards;
            opacity: 0;
            text-decoration: none;
            color: inherit;
        }
        .card:nth-child(2) { animation-delay: 0.2s; }

        .card::before {
            content: '';
            position: absolute;
            top: 0; left: 0; width: 100%; height: 4px;
            background: var(--dark-olive);
            transform: scaleX(0);
            transition: var(--transition);
            transform-origin: left;
        }

        .card:hover { 
            transform: translateY(-12px) scale(1.01); 
            box-shadow: 0 40px 80px rgba(90, 79, 47, 0.15); 
            border-color: var(--dark-olive);
            background: #fdfaf0;
        }
        .card:hover::before { transform: scaleX(1); }

        .card:hover .btn-filled { background: var(--accent); transform: translateY(-2px); }
        .card:hover .btn-outline { background: var(--dark-olive); color: var(--cream); transform: translateY(-2px); }

        .icon-box { 
            width: 80px; height: 80px; 
            background: var(--warm); 
            border-radius: 50%; 
            display: flex; align-items: center; justify-content: center; 
            margin-bottom: 35px; color: var(--dark-olive); 
            transition: var(--transition);
        }
        .card:hover .icon-box { 
            background: var(--dark-olive); 
            color: var(--cream); 
            transform: rotate(5deg) scale(1.1);
        }
        .icon-box svg { width: 34px; height: 34px; }

        .card h2 { font-family: 'Playfair Display', serif; font-size: 24px; font-weight: 700; margin-bottom: 20px; color: var(--dark-olive); }
        .card p { font-size: 14px; line-height: 1.7; color: var(--text-mid); margin-bottom: 40px; max-width: 320px; }

        .btn { 
            display: inline-flex; align-items: center; justify-content: center; 
            padding: 18px 40px; border-radius: 2px; 
            font-size: 11px; font-weight: 700; text-decoration: none; 
            text-transform: uppercase; letter-spacing: 2px; 
            transition: var(--transition); cursor: pointer; 
            width: 100%; border: 2px solid transparent; 
        }
        
        .btn-filled { background: var(--dark-olive); color: var(--cream); }
        .btn-filled:hover { background: var(--accent); transform: translateY(-2px); }
        
        .btn-outline { background: transparent; border-color: var(--dark-olive); color: var(--dark-olive); }
        .btn-outline:hover { background: var(--dark-olive); color: var(--cream); transform: translateY(-2px); }

        @keyframes fadeInUp {
            from { opacity: 0; transform: translateY(30px); }
            to { opacity: 1; transform: translateY(0); }
        }
        @keyframes fadeInDown {
            from { opacity: 0; transform: translateY(-20px); }
            to { opacity: 1; transform: translateY(0); }
        }

        @media (max-width: 768px) {
            .card-container { grid-template-columns: 1fr; gap: 24px; }
            .logo-box h1 { font-size: 42px; }
            .card { padding: 40px 30px; }
        }

        /* Footer Accent */
        .footer-note { margin-top: 60px; font-size: 11px; color: var(--text-light); letter-spacing: 1px; animation: fadeIn 2s ease; }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 0.5; } }
    </style>
</head>
<body>

    <div class="gateway-wrapper">
        <header>
            <div class="logo-box">
                <h1>Souveniria</h1>
                <span>Every Souvenir Carries a Story</span>
            </div>
            <p>System Access Gateway</p>
        </header>

        <div class="card-container">
            <!-- CUSTOMER PORTAL -->
            <a href="shop" class="card">
                <div class="icon-box">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
                </div>
                <h2>Customer Shop</h2>
                <p>Browse the Artisan Luxe catalog, test the checkout flow, and explore authentic Bicolano handcrafted treasures.</p>
                <div class="btn btn-filled">Enter Storefront →</div>
            </a>

            <!-- ADMIN PORTAL -->
            <a href="admin/" class="card">
                <div class="icon-box">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                </div>
                <h2>Admin Dashboard</h2>
                <p>Manage inventory, track live orders, view business analytics, and configure the Souveniria storefront experience.</p>
                <div class="btn btn-outline">Secure Login →</div>
            </a>
        </div>

        <div class="footer-note">
            &copy; 2026 Souveniria. Handcrafted with pride in the Bicol Region.
        </div>
    </div>

</body>
</html>
