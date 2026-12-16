'use strict';
/**
 * SCOC Store — OEM cockpit interface in SCOC DPF's look: obsidian surfaces
 * with navy hairline edges, SCOC red actions, blue brand detail and semantic
 * status colours.
 */
const SCOC = {
    bg: '#08090B', spine: '#0B0D11', sheet: '#0F1218',
    panel: '#0F1218', panelTop: '#141923', panelBottom: '#0A0C11', panelEdge: '#222A37',
    track: '#3A3D44', text: '#F4F4F2', dim: '#92969E', accent: '#E4002B',
    brandBlue: '#0066B1', cyan: '#00A0E9',
    fill: '#1B1D22', fill2: '#3A3D44',
    green: '#3BE37A', orange: '#E2A33A', red: '#E4002B',
    sections: ['#E4002B', '#E4002B', '#E4002B', '#E4002B'],
};
const THEMES = { scoc: SCOC, m_tricolour: SCOC };

function theme(id) { return THEMES[id] || SCOC; }

module.exports = { THEMES, theme };
