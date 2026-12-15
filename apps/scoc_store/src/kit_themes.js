'use strict';
/**
 * SCOC Store — OEM cockpit interface. Graphite working surfaces, restrained
 * separators, SCOC red actions, blue brand detail and semantic status colours.
 */
const SCOC = {
    bg: '#070708', spine: '#0B0C0E', sheet: '#111317',
    panel: '#111317', panelTop: '#171A21', panelBottom: '#1B1D22', panelEdge: '#3A3D44',
    track: '#3A3D44', text: '#F4F4F2', dim: '#92969E', accent: '#E4002B',
    brandBlue: '#0066B1', cyan: '#00A0E9',
    fill: '#1B1D22', fill2: '#3A3D44',
    green: '#3BE37A', orange: '#E2A33A', red: '#E4002B',
    sections: ['#E4002B', '#E4002B', '#E4002B', '#E4002B'],
};
const THEMES = { scoc: SCOC, m_tricolour: SCOC };

function theme(id) { return THEMES[id] || SCOC; }

module.exports = { THEMES, theme };
