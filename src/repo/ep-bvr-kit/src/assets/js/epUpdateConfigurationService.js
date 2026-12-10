// Copyright (c) 2024 Siemens
/**
 * @module js/epUpdateConfigurationService
 */

import clipboardService from 'js/tcClipboardService';
/**
 * Get tabs which need to exclude for add panel
 *
 * @param {Object} pageType  The page type
 * @param {Boolean} isShareSupported - To check if share supported
 * @returns {String} The tabs need to exclude
 */
export function getTabsToExclude( pageType, isShareSupported ) {
    if( pageType.isPlantBop ) {
        return 'palette';
    } else if( pageType.isClassicBop ) {
        return 'palette';
    } else if( pageType.isProductBop && !isShareSupported ) {
        return 'palette';
    } else if( pageType.epIsWIACmd ) {
        return 'palette,classification';
    }
    return '';
}

/**
 * Get valid selection state for pallete
 *
 * @param {Object} objectType - [Optional] The type of object
 * @returns {Boolean} The status of the valid selection
 */
export function getValidSelectionForPalette( objectType = '' ) {
    let clipboardData = clipboardService.getContents();
    if( clipboardData.length === 0 ) { return false; }
    if( objectType === 'Mbc0FuncGroup' && clipboardData[ 0 ].props.mbc0BopQualifier && clipboardData[ 0 ].props.mbc0BopQualifier.dbValues.includes( 'FunctionalGroup' ) ||
        objectType !== 'Mbc0FuncGroup' && ( !clipboardData[ 0 ].props.mbc0BopQualifier || !clipboardData[ 0 ].props.mbc0BopQualifier.dbValues.includes( 'FunctionalGroup' ) ) ) {
        return true;
    }
    return false;
}

export default {
    getTabsToExclude,
    getValidSelectionForPalette
};
