'use strict';
/**
 * Colour scheme for kit-drawn screens. SCOC Store: a dark, flat store look (black, grouped cards, one blue
 * accent, system greens, oranges and reds); every screen names m_tricolour, which is this scheme.
 */
// glass: surfaces are white at a low alpha over a deep page lit by two soft brand glows (am_gpu.js), with hairline edges
const SCOC = {
    bg: '#05060a', panelTop: '#ffffff12', panelBottom: '#ffffff0c', panelEdge: '#ffffff1c',
    track: '#ffffff1f', text: '#f4f5f7', dim: '#9399aa', accent: '#0a84ff',
    fill: '#ffffff17', fill2: '#ffffff28', green: '#30d158', orange: '#ff9f0a', red: '#ff453a',
    glow: ['#0066b1', '#00a0e9'],
};
const THEMES = { scoc: SCOC, m_tricolour: SCOC };

function theme(id) { return THEMES[id] || SCOC; }

module.exports = { THEMES, theme };
