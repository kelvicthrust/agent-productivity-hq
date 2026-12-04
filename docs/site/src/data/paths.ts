const base = import.meta.env.BASE_URL.replace(/\/$/, '');

export const pages = {
  home: `${base}/`,
  paseo: `${base}/paseo/`,
  whatsNew: `${base}/whats-new/`,
};

export const assets = {
  logo: `${base}/favicon.svg`,
  paseo: `${base}/images/paseo-hq.png`,
  paseoMobile: `${base}/images/paseo-hq-mobile.png`,
};
