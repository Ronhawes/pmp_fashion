// Shop details shown across the site. Edit here.
export const shop = {
  name: 'PMP Fashion',
  phoneDisplay: '+254 181 117288',
  phoneIntl: '254181117288', // used for WhatsApp and tel: links
  address: '131 School Grove, Westland',
  city: 'Nairobi, Kenya',
  instagram: 'pmp_fashions',
};
export const wa = (text) => `https://wa.me/${shop.phoneIntl}?text=${encodeURIComponent(text)}`;
export const CATEGORIES = { dresses: 'Dresses', evening: 'Evening', sets: 'Two-piece sets', denim: 'Denim' };
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];
export const STATUSES = ['new', 'confirmed', 'sent', 'completed', 'cancelled'];
