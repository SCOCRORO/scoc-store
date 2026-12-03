'use strict';
/**
 * Colour scheme for kit-drawn screens. SCOC Store: a dark, flat store look (black, grouped cards, one blue
 * accent, system greens, oranges and reds); every screen names m_tricolour, which is this scheme.
 */
// glass: surfaces are white at a low alpha over a deep page lit by two soft brand glows (am_gpu.js), with hairline edges
const SCOC = {
    bg: '#06060b', panelTop: '#ffffff14', panelBottom: '#ffffff14', panelEdge: '#ffffff1f',
    track: '#ffffff1f', text: '#ffffff', dim: '#a1a1b0', accent: '#0a84ff',
    fill: '#ffffff1a', fill2: '#ffffff2b', green: '#30d158', orange: '#ff9f0a', red: '#ff453a',
    glow: ['#5b4cff', '#0a84ff'],
};
const THEMES = { scoc: SCOC, m_tricolour: SCOC };

function theme(id) { return THEMES[id] || SCOC; }

module.exports = { THEMES, theme };
