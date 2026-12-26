(function () {
    const PAGES = [
        { file: 'index.html', label: 'Pedidos' },
        { file: 'cozinha.html', label: 'Cozinha' },
        { file: 'historicos.html', label: 'Históricos' }
    ];

    const params = new URLSearchParams(window.location.search);
    const isEmbedded = params.get('embedded') === '1' || window.self !== window.top;

    function resolveCurrentPage() {
        const path = window.location.pathname.toLowerCase();
        if (path.endsWith('/cozinha.html') || path.endsWith('cozinha.html')) return 'cozinha.html';
        if (path.endsWith('/historicos.html') || path.endsWith('historicos.html')) return 'historicos.html';
        return 'index.html';
    }

    const hostPage = resolveCurrentPage();

    if (isEmbedded) {
        const embedStyle = document.createElement('style');
        embedStyle.textContent = `
            header.top-nav,
            header.history-header {
                display: none !important;
            }
            body {
                height: 100vh !important;
            }
        `;
        document.head.appendChild(embedStyle);

        window.addEventListener('message', event => {
            if (event.origin !== window.location.origin || !event.data) return;
            if (event.data.type === 'canela:open-order' && event.data.orderId) {
                localStorage.setItem('canela_open_order_id', event.data.orderId);
                if (typeof window.openRequestedOrderEditor === 'function') {
                    window.openRequestedOrderEditor();
                }
            }
        });

        window.CanelaNavShell = {
            isEmbedded: true,
            switchTo(page, opts = {}) {
                window.parent.postMessage({
                    type: 'canela:switch',
                    page,
                    orderId: opts.orderId || null
                }, window.location.origin);
            }
        };
        return;
    }

    const shellStyle = document.createElement('style');
    shellStyle.textContent = `
        .canela-nav-tabs {
            display: inline-flex;
            align-items: center;
            gap: 0.35rem;
            background: rgba(0, 0, 0, 0.28);
            padding: 0.25rem;
            border-radius: 10px;
            border: 1px solid rgba(255, 187, 0, 0.28);
        }
        .canela-nav-tab {
            appearance: none;
            border: none;
            background: transparent;
            color: #f5efe6;
            font-weight: 700;
            font-size: 0.85rem;
            padding: 0.45rem 0.8rem;
            border-radius: 7px;
            cursor: pointer;
            transition: background 0.16s ease, color 0.16s ease, transform 0.12s ease;
            white-space: nowrap;
        }
        .canela-nav-tab:hover {
            background: rgba(255, 187, 0, 0.16);
            color: #ffbb00;
        }
        .canela-nav-tab.active {
            background: #ffbb00;
            color: #3b0608;
            box-shadow: 0 2px 8px rgba(255, 187, 0, 0.35);
        }
        .canela-nav-tab:active {
            transform: scale(0.97);
        }
        .history-header .canela-nav-tabs {
            background: #f5f0ed;
            border-color: #e0d8d4;
        }
        .history-header .canela-nav-tab {
            color: #4d090e;
        }
        .history-header .canela-nav-tab:hover {
            background: rgba(116, 19, 27, 0.1);
            color: #74131b;
        }
        .history-header .canela-nav-tab.active {
            background: #74131b;
            color: #ffffff;
            box-shadow: 0 2px 8px rgba(116, 19, 27, 0.25);
        }
        body.canela-showing-frame {
            display: flex !important;
            flex-direction: column !important;
            height: 100vh !important;
            overflow: hidden !important;
        }
        #canela-shell-frames {
            display: none;
            flex: 1 1 auto;
            width: 100%;
            min-height: 0;
            position: relative;
            z-index: 5;
            background: transparent;
        }
        body.canela-showing-frame #canela-shell-frames {
            display: block;
        }
        body.canela-showing-frame > main,
        body.canela-showing-frame > .cart-bar,
        body.canela-showing-frame > div:not(#canela-shell-frames):not(.notification-overlay):not(.overlay) {
            display: none !important;
        }
        body.canela-showing-frame .canela-host-only {
            display: none !important;
        }
        .canela-shell-frame {
            display: none;
            width: 100%;
            height: 100%;
            border: 0;
            background: transparent;
        }
        .canela-shell-frame.active {
            display: block;
        }
        @media (max-width: 720px) {
            .canela-nav-tabs {
                width: 100%;
                justify-content: space-between;
            }
            .canela-nav-tab {
                flex: 1;
                text-align: center;
                padding: 0.42rem 0.45rem;
                font-size: 0.8rem;
            }
        }
    `;
    document.head.appendChild(shellStyle);

    let framesContainer = null;
    const frames = {};
    const navButtons = {};
    let activePage = hostPage;

    function buildNavTabs(container) {
        if (!container) return;
        // Remove old direct navigation links so the header becomes a unified tab bar
        container.querySelectorAll('a[href$="index.html"], a[href$="cozinha.html"], a[href$="historicos.html"]').forEach(el => el.remove());

        // Mark non-nav, non-status items as host-only so they tuck cleanly when switching modules
        Array.from(container.children).forEach(child => {
            if (child.id === 'conn-status' || child.id === 'status' || child.id === 'history-status') return;
            if (child.id === 'waiter-display') return;
            child.classList.add('canela-host-only');
        });

        const nav = document.createElement('nav');
        nav.className = 'canela-nav-tabs';
        nav.setAttribute('aria-label', 'Navegação principal');

        PAGES.forEach(page => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `canela-nav-tab${page.file === hostPage ? ' active' : ''}`;
            btn.textContent = page.label;
            btn.dataset.page = page.file;
            btn.addEventListener('click', () => switchTo(page.file));
            navButtons[page.file] = btn;
            nav.appendChild(btn);
        });

        container.insertBefore(nav, container.firstChild);
    }

    function ensureFramesContainer() {
        if (framesContainer) return framesContainer;
        framesContainer = document.createElement('div');
        framesContainer.id = 'canela-shell-frames';
        const header = document.querySelector('header.top-nav, header.history-header');
        if (header && header.parentNode) {
            header.parentNode.insertBefore(framesContainer, header.nextSibling);
        } else {
            document.body.appendChild(framesContainer);
        }
        return framesContainer;
    }

    function sendOpenOrderToFrame(frame, orderId) {
        if (!frame || !orderId) return;
        const post = () => {
            try {
                frame.contentWindow.postMessage({ type: 'canela:open-order', orderId }, window.location.origin);
            } catch (e) { }
        };
        if (frame.dataset.loaded === '1') post();
        else frame.addEventListener('load', post, { once: true });
    }

    function switchTo(targetPage, opts = {}) {
        const valid = PAGES.some(p => p.file === targetPage) ? targetPage : hostPage;
        activePage = valid;

        Object.entries(navButtons).forEach(([file, btn]) => {
            btn.classList.toggle('active', file === valid);
        });

        if (valid === hostPage) {
            document.body.classList.remove('canela-showing-frame');
            Object.values(frames).forEach(frame => frame.classList.remove('active'));
            if (opts.orderId && hostPage === 'index.html') {
                localStorage.setItem('canela_open_order_id', opts.orderId);
                if (typeof window.openRequestedOrderEditor === 'function') {
                    window.openRequestedOrderEditor();
                }
            }
        } else {
            const container = ensureFramesContainer();
            document.body.classList.add('canela-showing-frame');
            Object.values(frames).forEach(frame => frame.classList.remove('active'));

            let frame = frames[valid];
            if (!frame) {
                frame = document.createElement('iframe');
                frame.className = 'canela-shell-frame';
                frame.src = `${valid}?embedded=1`;
                frame.title = (PAGES.find(p => p.file === valid) || {}).label || valid;
                frame.addEventListener('load', () => {
                    frame.dataset.loaded = '1';
                });
                frames[valid] = frame;
                container.appendChild(frame);
            }
            frame.classList.add('active');
            if (opts.orderId && valid === 'index.html') {
                sendOpenOrderToFrame(frame, opts.orderId);
            }
        }

        try {
            const currentUrl = new URL(window.location.href);
            if (!currentUrl.pathname.endsWith(valid)) {
                window.history.replaceState({ page: valid }, '', valid);
            }
        } catch (e) { }
    }

    function initShell() {
        const header = document.querySelector('header.top-nav, header.history-header');
        if (!header) return;
        const actions = header.querySelector('.header-actions, .history-nav');
        buildNavTabs(actions || header);
    }

    window.addEventListener('message', event => {
        if (event.origin !== window.location.origin || !event.data) return;
        if (event.data.type === 'canela:switch' && event.data.page) {
            switchTo(event.data.page, { orderId: event.data.orderId });
        }
    });

    window.CanelaNavShell = {
        isEmbedded: false,
        get activePage() { return activePage; },
        switchTo
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initShell);
    } else {
        initShell();
    }
})();
