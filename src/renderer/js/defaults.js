(function () {
  const I = (window.Imza = window.Imza || {});

  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

  const FONTS = [
    { label: 'Arial', value: 'Arial, Helvetica, sans-serif' },
    { label: 'Helvetica', value: 'Helvetica, Arial, sans-serif' },
    { label: 'Segoe UI', value: "'Segoe UI', Tahoma, Arial, sans-serif" },
    { label: 'Calibri', value: "Calibri, Candara, 'Segoe UI', Arial, sans-serif" },
    { label: 'Verdana', value: 'Verdana, Geneva, sans-serif' },
    { label: 'Tahoma', value: 'Tahoma, Verdana, sans-serif' },
    { label: 'Trebuchet MS', value: "'Trebuchet MS', Helvetica, sans-serif" },
    { label: 'Lucida Sans', value: "'Lucida Sans Unicode', 'Lucida Grande', sans-serif" },
    { label: 'Georgia', value: "Georgia, 'Times New Roman', serif" },
    { label: 'Times New Roman', value: "'Times New Roman', Times, serif" },
    { label: 'Garamond', value: 'Garamond, Georgia, serif' },
    { label: 'Courier New', value: "'Courier New', Courier, monospace" },
  ];

  const TEMPLATES = [
    { id: 'klasik', name: 'Klasik', desc: 'Solda logo/fotoğraf, dikey çizgi, sağda bilgiler' },
    { id: 'dikey', name: 'Dikey', desc: 'Alt alta yerleşim, yatay ayırıcı çizgi' },
    { id: 'modern', name: 'Modern', desc: 'Fotoğraf + bilgiler, altta logo ve sosyal şerit' },
    { id: 'kartvizit', name: 'Kartvizit', desc: 'Renkli kenarlı, zeminli kart görünümü', cardBg: true },
    { id: 'serit', name: 'Kurumsal Şerit', desc: 'Ana renkte başlık şeridi, altında bilgiler', header: true },
    { id: 'minimal', name: 'Minimal', desc: 'Sadece metin, tek satırda iletişim; fotoğraf yok' },
  ];

  const CONTACT_TYPES = {
    phone: { name: 'Telefon', label: 'T', icon: 'phone', placeholder: '+90 212 000 00 00' },
    mobile: { name: 'Cep telefonu', label: 'M', icon: 'smartphone', placeholder: '+90 5xx xxx xx xx' },
    email: { name: 'E-posta', label: 'E', icon: 'mail', placeholder: 'ad.soyad@sirket.com' },
    website: { name: 'Web sitesi', label: 'W', icon: 'globe', placeholder: 'www.sirket.com' },
    address: { name: 'Adres', label: 'A', icon: 'map-pin', placeholder: 'Mahalle, Cadde No, İlçe / İl' },
    fax: { name: 'Faks', label: 'F', icon: 'printer', placeholder: '+90 212 000 00 01' },
    custom: { name: 'Özel alan', label: '', icon: 'link', placeholder: 'Değer' },
  };

  const CONTACT_ICONS = [
    'phone', 'smartphone', 'mail', 'globe', 'map-pin', 'printer', 'link', 'calendar', 'building-2',
    'user', 'briefcase', 'message-circle', 'clock', 'headset', 'send', 'star', 'award', 'at-sign', 'house',
  ];

  const SOCIAL_NETWORKS = [
    { id: 'linkedin', placeholder: 'linkedin.com/in/kullanici' },
    { id: 'x', placeholder: 'x.com/kullanici' },
    { id: 'instagram', placeholder: 'instagram.com/kullanici' },
    { id: 'facebook', placeholder: 'facebook.com/sayfa' },
    { id: 'youtube', placeholder: 'youtube.com/@kanal' },
    { id: 'tiktok', placeholder: 'tiktok.com/@kullanici' },
    { id: 'github', placeholder: 'github.com/kullanici' },
    { id: 'whatsapp', placeholder: '905xxxxxxxxx veya wa.me/…' },
    { id: 'telegram', placeholder: 't.me/kullanici' },
    { id: 'threads', placeholder: 'threads.net/@kullanici' },
    { id: 'bluesky', placeholder: 'bsky.app/profile/…' },
    { id: 'behance', placeholder: 'behance.net/kullanici' },
    { id: 'dribbble', placeholder: 'dribbble.com/kullanici' },
    { id: 'medium', placeholder: 'medium.com/@kullanici' },
    { id: 'pinterest', placeholder: 'pinterest.com/kullanici' },
    { id: 'website', placeholder: 'www.sirket.com' },
  ];

  const PALETTES = [
    { name: 'Lacivert', primary: '#1E3A8A' },
    { name: 'Mavi', primary: '#0F62FE' },
    { name: 'Turkuaz', primary: '#0E9F9A' },
    { name: 'Yeşil', primary: '#15803D' },
    { name: 'Turuncu', primary: '#EA580C' },
    { name: 'Kırmızı', primary: '#DC2626' },
    { name: 'Bordo', primary: '#9F1239' },
    { name: 'Mor', primary: '#6D28D9' },
    { name: 'Altın', primary: '#B7791F' },
    { name: 'Antrasit', primary: '#262626' },
  ];

  const KVKK_TEXT =
    'GİZLİLİK UYARISI: Bu e-posta ve ekleri yalnızca alıcısına özel olup gizli bilgiler içerebilir. ' +
    'Yanlışlıkla size ulaştıysa lütfen göndereni bilgilendirip e-postayı siliniz; içeriğin kopyalanması, ' +
    'dağıtılması veya kullanılması yasaktır. Kişisel verileriniz 6698 sayılı Kişisel Verilerin Korunması ' +
    'Kanunu (KVKK) kapsamında işlenmektedir.';

  const ECO_TEXT = 'Lütfen gerekmedikçe bu e-postayı yazdırmayınız. Doğayı koruyalım.';

  function contact(type, value = '', extra = {}) {
    const t = CONTACT_TYPES[type] || CONTACT_TYPES.custom;
    return { id: uid(), type, label: t.label, icon: t.icon, value, link: '', visible: true, ...extra };
  }

  function defaultStyle() {
    return {
      fontFamily: FONTS[0].value,
      fontSize: 13,
      lineHeight: 1.45,
      nameSize: 18,
      nameWeight: '700',
      nameUppercase: false,
      titleSize: 13,
      primaryColor: '#1E3A8A',
      nameColor: '#111827',
      titleColor: '#6B7280',
      textColor: '#374151',
      linkColor: '#374151',
      labelMode: 'icon',
      iconShape: 'circle',
      iconSize: 16,
      iconColor: '#1E3A8A',
      contactLayout: 'list',
      separator: '|',
      dividerShow: true,
      dividerColor: '#1E3A8A',
      dividerWidth: 2,
      dividerStyle: 'solid',
      spacing: 16,
      rowGap: 3,
      verticalAlign: 'middle',
      socialStyle: 'icon',
      socialShape: 'circle',
      socialSize: 22,
      socialColorMode: 'brand',
      socialColor: '#1E3A8A',
      cardBackground: '#F3F6FB',
      headerTextColor: '#FFFFFF',
      maxWidth: 600,
    };
  }

  function blankSignature(template = 'klasik') {
    return {
      id: uid(),
      name: 'Yeni imza',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      template,
      person: { fullName: '', title: '', department: '' },
      company: { name: '', slogan: '' },
      contacts: [contact('phone'), contact('mobile'), contact('email'), contact('website'), contact('address')],
      socials: [],
      images: {
        logo: { src: '', width: 120, link: '' },
        photo: { src: '', size: 84, shape: 'circle' },
        banner: { src: '', width: 480, link: '' },
      },
      cta: { enabled: false, text: 'Toplantı planlayın', url: '', bg: '#1E3A8A', color: '#FFFFFF', radius: 4 },
      disclaimer: { enabled: false, text: KVKK_TEXT, size: 10, color: '#9CA3AF' },
      hosting: { baseUrl: '' },
      style: defaultStyle(),
    };
  }

  function sampleSignature(template = 'klasik') {
    const s = blankSignature(template);
    s.name = 'Örnek imza';
    s.person = { fullName: 'Ayşe Yılmaz', title: 'Satış Müdürü', department: 'Kurumsal Satış' };
    s.company = { name: 'Örnek Teknoloji A.Ş.', slogan: '' };
    s.contacts = [
      contact('phone', '+90 212 555 01 23'),
      contact('mobile', '+90 532 555 45 67'),
      contact('email', 'ayse.yilmaz@ornek.com.tr'),
      contact('website', 'www.ornek.com.tr'),
      contact('address', 'Levent Mah. Büyükdere Cad. No:100, Beşiktaş / İstanbul'),
    ];
    s.socials = [
      { id: uid(), network: 'linkedin', url: 'linkedin.com/company/ornek' },
      { id: uid(), network: 'instagram', url: 'instagram.com/ornek' },
      { id: uid(), network: 'x', url: 'x.com/ornek' },
    ];
    s.images.logo.src = sampleLogo();
    s.images.logo.width = 110;
    return s;
  }

  function sampleLogo() {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="130" viewBox="0 0 320 130">' +
      '<rect x="4" y="17" width="96" height="96" rx="22" fill="#1E3A8A"/>' +
      '<path d="M30 87 L52 39 L74 87 Z" fill="#ffffff"/><circle cx="52" cy="73" r="8" fill="#1E3A8A"/>' +
      '<text x="118" y="75" font-family="Arial, Helvetica, sans-serif" font-size="52" font-weight="700" fill="#1E3A8A">ÖRNEK</text>' +
      '<text x="120" y="105" font-family="Arial, Helvetica, sans-serif" font-size="20" letter-spacing="6" fill="#6B7280">TEKNOLOJİ</text>' +
      '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function normalizeSignature(raw) {
    const base = blankSignature(raw && raw.template);
    const s = { ...base, ...(raw || {}) };
    s.id = s.id || uid();
    s.person = { ...base.person, ...(raw && raw.person) };
    s.company = { ...base.company, ...(raw && raw.company) };
    s.images = {
      logo: { ...base.images.logo, ...(raw && raw.images && raw.images.logo) },
      photo: { ...base.images.photo, ...(raw && raw.images && raw.images.photo) },
      banner: { ...base.images.banner, ...(raw && raw.images && raw.images.banner) },
    };
    s.cta = { ...base.cta, ...(raw && raw.cta) };
    s.disclaimer = { ...base.disclaimer, ...(raw && raw.disclaimer) };
    s.hosting = { ...base.hosting, ...(raw && raw.hosting) };
    s.style = { ...base.style, ...(raw && raw.style) };
    s.contacts = Array.isArray(raw && raw.contacts)
      ? raw.contacts.map((c) => ({ ...contact(c.type || 'custom'), ...c, id: c.id || uid() }))
      : base.contacts;
    s.socials = Array.isArray(raw && raw.socials) ? raw.socials.map((x) => ({ id: x.id || uid(), network: x.network, url: x.url || '' })) : [];
    if (!TEMPLATES.some((t) => t.id === s.template)) s.template = 'klasik';
    return s;
  }

  function stripPersonal(sig) {
    const s = JSON.parse(JSON.stringify(sig));
    s.person = { fullName: '', title: '', department: '' };
    s.images.photo.src = '';
    s.contacts = s.contacts.map((c) => (c.type === 'email' || c.type === 'mobile' ? { ...c, value: '' } : c));
    return s;
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  I.defaults = {
    uid,
    FONTS,
    TEMPLATES,
    CONTACT_TYPES,
    CONTACT_ICONS,
    SOCIAL_NETWORKS,
    PALETTES,
    KVKK_TEXT,
    ECO_TEXT,
    contact,
    defaultStyle,
    blankSignature,
    sampleSignature,
    normalizeSignature,
    stripPersonal,
    clone,
  };
})();
