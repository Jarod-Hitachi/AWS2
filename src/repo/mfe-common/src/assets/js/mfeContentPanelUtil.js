//@<COPYRIGHT>@
//==================================================
//Copyright 2020.
//Siemens Product Lifecycle Management Software Inc.
//All Rights Reserved.
//==================================================
//@<COPYRIGHT>@

/* global */

import popupSvc from 'js/popupService';
import tabRegistrySvc from 'js/tabRegistry.service';
import localStorage from 'js/localStorage';
import _ from 'lodash';

import appCtxService from 'js/appCtxService';

const CONTENT_PANEL_CMD_DISPLAY_MODE = 'mfeToolbarDisplayMode';
const ACTIVE_TAB_KEY_SUFFIX = '.activeTabKey';

/**
 * @module js/mfeContentPanelUtil
 */


let _popupRef = null;

/**
 * Set the tab data to be available in the command context
 *
 * Please use following object names in the commandContext for consistency:
 * inputObject - the object whose data is displayed in the tab
 * selection - the selected objects in the tab
 * name - the tab display name
 * contentCount - the number of objects displayed in the tab content
 * namePrefix - the tab display name prefix when displaying its content quantity as part of the tab display name
 * propertiesToLoad - the inputObject property which contains the objects to be displayed in the tab content
 *
 * @param {object} tabModel - the object where the current command context is saved
 * @param {object} commandContext - anything you want to be set as the command context
 */
export function setCommandContext( tabModel, commandContext ) {
    if( tabModel && commandContext && typeof commandContext === 'object' ) {
        tabModel.update( { ...tabModel.getValue(), ...commandContext } );
    }
}

/**
 * Will inititialize the contentPanelData in the data
 * @param {Object} contentPanelData Received from parent wrapper viewmodel
 * @param {Object} contentPanelName name of the content panel
 * @returns {Object} updated contentPanelData
 */
export function setContentPanelData( contentPanelData = {}, contentPanelName ) {
    const initData = { contentPanelName };
    // cmdDisplayOption can be one of [menu, toolbarBelowTabs, toolbarWithTabs] (Default: toolbarWithTabs)
    const toolbarDisplayData = getToolbarDisplayModesFromLS() || {};
    if ( contentPanelName && toolbarDisplayData[contentPanelName] ) {
        // Retain current cmdDisplayOption - from local storage
        initData.cmdDisplayOption = toolbarDisplayData[contentPanelName];
    } else {
        // Initialize cmdDisplayOption
        initData.cmdDisplayOption = contentPanelData.cmdDisplayOption ? contentPanelData.cmdDisplayOption : 'toolbarWithTabs';
    }

    return initData;
}



const getToolbarDisplayModesFromLS = () => {
    return JSON.parse( localStorage.get( CONTENT_PANEL_CMD_DISPLAY_MODE ) );
};

/**
 * Hide popup menu
 *
 */
export function hideMfePopupMenu() {
    if( _popupRef !== null ) {
        popupSvc.hide( _popupRef );
        _popupRef = null;
    }
}

/**
 * Makes Toobar below the tabs visible for mfeContentPanel
 *
 * @param {Object} contentPanelData received from area viewmodel
 */
export function showToolbarBelowTabs( contentPanelData ) {
    setMfeToolBarMode( contentPanelData, 'toolbarBelowTabs' );
    if( _popupRef !== null ) {
        popupSvc.hide( _popupRef );
        _popupRef = null;
    }
}

/**
 * set Toolbarmode
 *
 * @param {Object} contentPanelData received from parent view
 * @param {string} mode toolbarBelowTabs, toolbarWithTabs, menu
 */
export function setMfeToolBarMode( contentPanelData, mode ) {
    let newContentPanelData = { ...contentPanelData.value };
    newContentPanelData.cmdDisplayOption = mode;
    contentPanelData.update( newContentPanelData );
    if ( contentPanelData.contentPanelName ) {
        const toolbarDisplayData = getToolbarDisplayModesFromLS() || {};
        toolbarDisplayData[contentPanelData.contentPanelName] = mode;
        localStorage.publish( CONTENT_PANEL_CMD_DISPLAY_MODE, JSON.stringify( toolbarDisplayData ) );
    }
}


/**
 * set Toolbarmode
 *
 * @param {Object} contentPanelData received from parent view
 * @param {string} mode toolbarBelowTabs, toolbarWithTabs, menu
 */
export function setContentPanelVisibility( contentPanelName ) {
    appCtxService.updatePartialCtx( 'mfeHiddenPanels.'+contentPanelName+'.hide', true );
}

/**
 *
 * @param {object[]} tabs - the array of "tab" objects
 * @param {string} tabSetId - the id of the current tabSet
 * @param {string} tabIdToSelect - the tab key to select
 */
export function setSelectedTab( tabs, tabSetId, tabIdToSelect ) {
    const tabToSelect = _.find( tabs, ( tab ) =>  tab.tabKey === tabIdToSelect || tab.viewId === tabIdToSelect );
    tabRegistrySvc.changeTab( tabSetId, tabToSelect.tabKey );
}

/**
 * Update parentSelectionData with localSelectionData.
 * @param {*} sharedSelectionData parentSelectionData
 * @param {*} localSelectionData localSelectionData
 */
export function updateParentSelectionData( sharedSelectionData, localSelectionData ) {
    if( localSelectionData && sharedSelectionData ) {
        const newSelectionData = sharedSelectionData.getValue();
        newSelectionData.selected = localSelectionData.selected;
        sharedSelectionData.update( { ...newSelectionData } );
    }
}

/**
 * Sets viewModel's active tabKey to local storage
 * @param {String} tabSetId tab set id of tab Key
 * @param {String} tabKey - tabKey from tabData
 */
export function setActiveTabKeyOnLocalStorage( tabSetId, tabKey ) {
    if ( tabSetId ) {
        const key = tabSetId + ACTIVE_TAB_KEY_SUFFIX;
        localStorage.publish( key, tabKey );
    }
}

/**
 * Gets viewModel's active tabKey from local storage
 * @param {String} tabSetId tab set id of tab Key
 * @return {String} tabKey if exist on local storage, undefind otherwise
 */
export function getActiveTabKeyFromLocalStorage( tabSetId ) {
    if ( tabSetId ) {
        const key = tabSetId + ACTIVE_TAB_KEY_SUFFIX;
        return localStorage.get( key );
    }
    return undefined;
}

/**
 * Clears viewModel's active tabKey from local storage
 * @param {String} tabSetId tab set id of tab Key
 */
export function clearActiveTabKeyFromLocalStorage( tabSetId ) {
    if ( tabSetId ) {
        const key = tabSetId + ACTIVE_TAB_KEY_SUFFIX;
        localStorage.removeItem( key );
    }
}

const exports = {
    setContentPanelVisibility,
    setCommandContext,
    setContentPanelData,
    hideMfePopupMenu,
    setMfeToolBarMode,
    showToolbarBelowTabs,
    setSelectedTab,
    updateParentSelectionData,
    setActiveTabKeyOnLocalStorage,
    getActiveTabKeyFromLocalStorage,
    clearActiveTabKeyFromLocalStorage
};

export default exports;
