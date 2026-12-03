'use strict';
/**
 * Colour scheme for kit-drawn screens. SCOC Store: a dark, flat store look (black, grouped cards, one blue
 * accent, system greens, oranges and reds); every screen names m_tricolour, which is this scheme.
 */
const SCOC = {
    bg: '#000000', panelTop: '#1c1c1e', panelBottom: '#1c1c1e', panelEdge: '#38383a',
    track: '#2c2c2e', text: '#ffffff', dim: '#8e8e93', accent: '#0a84ff',
    fill: '#2c2c2e', fill2: '#3a3a3c', green: '#30d158', orange: '#ff9f0a', red: '#ff453a',
};
const THEMES = { scoc: SCOC, m_tricolour: SCOC };

function theme(id) { return THEMES[id] || SCOC; }

module.exports = { THEMES, theme };
