// Copyright (c) 2023 Siemens

/**
 *
 * @module propRenderTemplates/svTablePropertyRenderer
 */
var exports = {};

const CLASS_SPLM_TABLE_CELL = 'aw-splm-tableCellText';
const FONT_STYLE = 'font-style';

/**
 * This method highlighs in bold the table row representing second latest routine revision
 * @param {ViewModelObject} vmo the view model object of the table being used.
 * @param {HTMLElement} containerElement the direct HTML elements in the table to be modified.
 * @param {String} columnField which column's properties we want to modify.
 */
export let svCellRenderer = function( vmo, containerElement, columnField ) {
    var labelText = document.createElement( 'div' );
    labelText.textContent = vmo.props[ columnField ].dbValue;
    labelText.classList.add( CLASS_SPLM_TABLE_CELL );
    if(vmo.props.object_string.dbValue === 'Pending')
    {
        labelText.style[ FONT_STYLE ] = 'italic';
    }
    containerElement.appendChild( labelText );
};

export default exports = {
    svCellRenderer
};
