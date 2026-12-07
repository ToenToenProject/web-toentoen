export type NavLink = {
    label: string;
    href: string;
};

export const HEADER_LINKS: NavLink[] = [
    { label: 'Home', href: '/' },
    { label: 'About Us', href: '/about' },
    { label: 'Product', href: '/product' },
    { label: 'Team', href: '/team' },
    { label: 'News', href: '/news' },
];

export type FooterSection = {
    title: string;
    links: NavLink[];
};

export const FOOTER_SECTIONS: FooterSection[] = [
    {
        title: 'PRODUK & LAYANAN',
        links: [
            { label: 'User App', href: 'https://play.google.com/store/apps/details?id=com.toentoen.customer' },
            { label: 'Merchant App', href: 'https://play.google.com/store/apps/details?id=com.toentoen.merchant' },
            { label: 'Paket Harga Merchant', href: '/product#pricing' },
        ],
    },
    {
        title: 'PERUSAHAAN',
        links: [
            { label: 'Tentang Kami', href: '/about' },
            { label: 'Tim & Karir', href: '/team' },
            { label: 'Berita & Edukasi', href: '/news' },
        ],
    },
    {
        title: 'BANTUAN & LEGAL',
        links: [
            { label: 'Contact Us', href: '/contact-us' },
            { label: 'Kebijakan Privasi', href: '/privacy-policy' },
            { label: 'Syarat & Ketentuan', href: '/terms-of-service' },
        ],
    },
];
