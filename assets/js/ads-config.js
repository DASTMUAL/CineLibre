// Non-intrusive ad & player facade configuration for CineLibre.
// Masks external iframes behind a click-to-play facade (improves load performance too)
// and provides opt-in slots for skippable pre-roll or a below-player sponsor banner.
window.CINELIBRE_ADS_CONFIG = window.CINELIBRE_ADS_CONFIG || {
    facadeEnabled: true,
    preroll: {
        enabled: false,
        durationSeconds: 5,
        skipAfterSeconds: 3,
        label: 'Espacio patrocinado',
        html: ''
    },
    playerBanner: {
        enabled: false,
        label: 'Patrocinador',
        html: ''
    },
    homeTopBanner: {
        enabled: false,
        label: 'Espacio patrocinado',
        html: ''
    },
    homeBottomBanner: {
        enabled: false,
        label: 'Espacio patrocinado',
        html: ''
    }
};
