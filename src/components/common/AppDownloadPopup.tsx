import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

const STORAGE_KEY = 'nss_app_popup_shown';

const APP_STORE_BADGE = '/assets/images/badge-app-store.svg';
const GOOGLE_PLAY_BADGE = '/assets/images/badge-google-play.png';

const loadImage = (src: string) =>
    new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = img.onerror = () => resolve();
        img.src = src;
    });

// The popup opens in its final layout: the bold heading font (nothing else on
// the home page uses it, so it isn't downloaded yet) and the store badges are
// fetched during the delay, instead of swapping in after it's on screen.
const assetsReady = () =>
    Promise.all([
        document.fonts?.load('700 20px "LT Wave"').catch(() => undefined),
        loadImage(APP_STORE_BADGE),
        loadImage(GOOGLE_PLAY_BADGE),
    ]);

const AppDownloadPopup = () => {
    const [visible, setVisible] = useState(false);
    const { pathname } = useLocation();

    useEffect(() => {
        // Not on pages for people who already have an account.
        if (/^\/(admin|account|coach|signin|user|checkout)(\/|$)/.test(pathname)) return;
        if (sessionStorage.getItem(STORAGE_KEY)) return;
        let cancelled = false;
        const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
        // At least 1.5s after the page opens; on a very slow connection, open
        // anyway after 5s (the badges keep their size, so only the font could change).
        Promise.all([wait(1500), Promise.race([assetsReady(), wait(5000)])]).then(() => {
            if (cancelled) return;
            setVisible(true);
            sessionStorage.setItem(STORAGE_KEY, '1');
        });
        return () => { cancelled = true; };
    }, [pathname]);

    if (!visible) return null;

    return (
        <div
            className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-sm px-4"
            onClick={() => setVisible(false)}
        >
            <div
                className="bg-[#111] border border-white/10 rounded-2xl p-8 max-w-sm w-full text-center shadow-2xl"
                onClick={(e) => e.stopPropagation()}
            >
                <h2 className="text-white text-xl font-bold mb-2 leading-snug">
                    Get The Full Next Star Experience
                </h2>
                <p className="text-gray-400 text-sm mb-7">
                    Download our mobile app today
                </p>
                <div className="flex justify-center items-center gap-4">
                    <a
                        href="https://apps.apple.com/us/app/next-star-soccer/id6754170423"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        <img
                            src={APP_STORE_BADGE}
                            alt="Download on the App Store"
                            width={108}
                            height={36}
                            className="h-9 w-auto"
                        />
                    </a>
                    <a
                        href="https://play.google.com/store/apps/details?id=com.nextstarsoccer.nextstar&hl=en_US"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        <img
                            src={GOOGLE_PLAY_BADGE}
                            alt="Get it on Google Play"
                            width={121}
                            height={36}
                            className="h-9 w-auto"
                        />
                    </a>
                </div>
                <button
                    className="mt-6 text-gray-500 text-xs hover:text-gray-300 transition-colors"
                    onClick={() => setVisible(false)}
                >
                    Not now
                </button>
            </div>
        </div>
    );
};

export default AppDownloadPopup;
