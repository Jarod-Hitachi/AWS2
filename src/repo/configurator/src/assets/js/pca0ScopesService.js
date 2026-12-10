// Copyright (c) 2022 Siemens

/**
 * Helper service for Pca0Scopes View
 *
 * @module js/pca0ScopesService
 */
import appCtxSvc from 'js/appCtxService';
import configuratorUtils from 'js/configuratorUtils';
import cdm from 'soa/kernel/clientDataModel';
import eventBus from 'js/eventBus';
import viewModelObjectSvc from 'js/viewModelObjectService';
import pca0CommonUtils from 'js/pca0CommonUtils';
import Pca0Constants from 'js/Pca0Constants';
import _ from 'lodash';
let exports = {};


/**
 * This function updates the dp with the scopes info
 * @param {Object} dp - data provider
 * @param {Object} scopesList - scopesList
 * @param {Object} oldVMObjectsIndicatorsOnly - existing loadedVMObjects indicators only
 * @returns {Object} New scopes list
 */
let _refreshDataProviderWithScopeInfo = function( dp, scopesList, oldVMObjectsIndicatorsOnly ) {
    let newScopesList = [];
    let viewModelCollection = dp.getViewModelCollection();
    let loadedVMObjects = [ ...viewModelCollection.getLoadedViewModelObjects() ];

    scopesList.forEach( function( scope ) {
        if( scope ) {
            const loadedVMO = _.find( loadedVMObjects, { uid: scope.uid } );
            let updateVMO = loadedVMO ? cdm.getObject( loadedVMO.uid ) : undefined;
            if( updateVMO ) {
                updateVMO = viewModelObjectSvc.createViewModelObject( loadedVMO.uid, 'EDIT' );
                updateVMO.tabKey = loadedVMO.uid;
                updateVMO.name = loadedVMO.cellHeader1;
            } else {
                updateVMO = loadedVMO ? { ...loadedVMO } : { ...scope };
            }
            _.set( updateVMO, 'indicators', scope.vmo.indicators );
            _.set( scope, 'indicators', scope.vmo.indicators );
            _.set( updateVMO, 'iconId', _.get( scope, 'vmo.indicators.0.image' ) ); // This change to show icon on TAB view currently it supports only one icon.
            newScopesList.push( updateVMO );
        }
    } );
    //do not unnecessarily update the dp if it's already clear
    _refreshIndicatorsInDataProvider( dp, oldVMObjectsIndicatorsOnly, newScopesList );
    return newScopesList;
};

/**
 * This function updates the dp with the updated VMO with refreshed indicators only if there are changes in indicator statuses
 * thus helping avoid unnecessary dp updates that also cause selection change events
 * @param {Object} dp - data provider
 * @param {Array} oldVMObjectsIndicatorsOnly - existing loadedVMObjects indicators only
 * @param {Array} newVMObjects - newVMObjects list
 */
let _refreshIndicatorsInDataProvider = (  dp, oldVMObjectsIndicatorsOnly, newVMObjects ) => {
    //do not unnecessarily update the dp if it's already clear
    let newVMObjectsIndicatorsOnly = newVMObjects.map( vmo => _.pick( vmo, [ 'indicators' ] ) );

    let isScopesSame = _.isEqual( newVMObjectsIndicatorsOnly, oldVMObjectsIndicatorsOnly );
    if( !isScopesSame ) {
        dp.update( newVMObjects );
    }
};

/**
 * This API is called when Variant Configuration tab is loaded (scopes are loaded for the first time)
 * and change in loaded Variant Rule occurs (either new loaded rule or removed)
 * Force selection of first Scope
 * @param {Object} soaResponse - The soa response return
 * @param {Object} scopesListDataProvider - data provider to show items in list
 * @param {Object} scopes - The atomic data for scopes
 * @param {String} scopeUid - The scopeUid optional; if not defined the first one is set
 */
let _selectScopeByUid = function( soaResponse, scopesListDataProvider, scopes, scopeUid ) {
    let newScopes = { ...scopes };

    if( newScopes.scopesList && newScopes.scopesList.length > 0 ) {
        var currentScopeUidIndex = 0;
        // scopeUid undefined means selecting the first scope
        if( !_.isUndefined( scopeUid ) ) {
            currentScopeUidIndex = _.findIndex( newScopes.scopesList, ( vmo ) => vmo.uid === scopeUid );
        } else {
            //generally it's the first one as a defualt but for the prev next navigation use case the default index might not be the 0 one
            //so find the currently expanded one as the defualt one, this also insures that we'll never present an ampty features panel
            currentScopeUidIndex = _.findIndex( newScopes.scopesList, ( vmo ) => _.get( vmo, 'families.length' ) > 0 );
        }
        if( currentScopeUidIndex > -1 ) {
            // Refresh middle panel with data coming from 1st scope/group
            // soaResponse when loading all scopes contains information on 1st group
            // Cache soaReponse, to be used in MiddlePanel without calling unnecessary SOA

            exports.handleScopeSelectionChange( scopesListDataProvider, { scopeUid: newScopes.scopesList[ currentScopeUidIndex ].uid, loadScopeData: false, soaResponse: soaResponse } );
        }
    }
};

/**
 * Returns true if it is a deselection and also re-sets the selection in the selection model to the former selection
 * @param {Object} listProvider - listProvider with selection model
 * @returns {Boolean} true in case of the deselection
 */
let _preventDeselection = ( listProvider ) => {
    let ret = false;
    let fscContext = appCtxSvc.getCtx( Pca0Constants.FSC_CONTEXT );
    const currentSelectionInList = listProvider.selectionModel.getSelection()[ 0 ];
    const isCurrentScopeEmpty = _.isEmpty( fscContext.currentScope );

    //if this is a deselection, reselect and skip all the handling, if it is a reset selection, do nothing
    if( _.isEmpty( currentSelectionInList ) && _.get( listProvider, 'selectionModel.selectionState' ) === 'none' ) {
        if( !isCurrentScopeEmpty ) {
            listProvider.selectionModel.setSelection( fscContext.currentScope );
        }
        ret = true;
    }
    return ret;
};

/**
 * This API is responsible for triggering actions to initialize configuration data
 *
 * @param {Object} data - The view data
 * @param {Boolean } applySettings - flag for apply settings
 */
export let getConfigurationData = function( data, applySettings ) {
    var fscContext = appCtxSvc.getCtx( Pca0Constants.FSC_CONTEXT );

    // Note: when entering FSC with loaded SVR/CBOS, event "Pca0Scopes.loadedSVRChanged" was fired
    // but Active Settings are not fetched yet: SKIP all actions
    if( data.eventMap && Object.keys( data.eventMap ).indexOf( 'Pca0Scopes.loadedSVRChanged' ) !== -1 ) {
        delete data.eventMap[ 'Pca0Scopes.loadedSVRChanged' ];

        // Scenario: entering FSC with SVR/CBOS
        if( _.isUndefined( data.eventData ) && ( _.isUndefined( fscContext.appliedSettings ) || Object.keys( fscContext.appliedSettings ).length === 0 ) ) {
            return;
        }
        // Scenario: loading SVR
        if( !applySettings ) {
            delete fscContext.appliedSettings;
        }
    }
};

/**
 * This API processes the server response and constructs the client data model
 * @param {Object} response - The response received by SOA service
 * @param {Object} scopesListDataProvider - The view data
 * @param {Object} scopeInfo - VM Data to store list of scope VMO'S
 * @param {boolean} isFullScreen - True if fullscreen else false
 * @param {String} moduleHierarchy -  temporary transmit the module hierarchy in order to determine the read only groups an families
 * @return {Object} - Returns scopelist that we want to show and determines visibility of text box
 */
export let getScopesData = function( response, scopesListDataProvider, scopeInfo, isFullScreen, moduleHierarchy, variantRuleData ) {
    var fscContext = appCtxSvc.getCtx( Pca0Constants.FSC_CONTEXT );
    let moduleHierarchyString = exports.getConfigurationModuleHierarchy( moduleHierarchy );
    let scopeInfoCopy = { ...scopeInfo };
    // Delete reassessSelections from context now that configuration data has been refreshed
    // It might have been set when updating settings
    delete fscContext.reassessSelections;

    //in guided mode the new response is variabilityTreeData = [], but in manual mode is an object with props but no childrenUids
    if( _.isEmpty( response.variabilityTreeData ) ||  response.variabilityTreeData.length === 1 && _.isEmpty( response.variabilityTreeData[0].childrenUids )  ) {
        scopeInfoCopy.scopesList = null;
        eventBus.publish( 'Pca0Scopes.noVariabilityReasons', {} );

        delete fscContext.currentScope;
        let selectionModel = scopesListDataProvider.selectionModel;
        selectionModel.setSelection( [] );
        eventBus.publish( 'Pca0Features.clearScopeData' );
        appCtxSvc.updateCtx( Pca0Constants.FSC_CONTEXT, fscContext );
        return {
            scopesList: [],
            isfilterBoxVisible: false
        };
    }

    let newVariantRuleData = { ...variantRuleData.getValue() };
    if( !_.isEmpty( response.selectedExpressions ) ) {
        const selectedExpressionsJson = configuratorUtils.convertSelectedExpressionJsonStringToObject( response.selectedExpressions );
        const nonGridableExpressionsList = pca0CommonUtils.getNonGridableExpressionList( selectedExpressionsJson );

        if( !_.isEmpty( nonGridableExpressionsList ) && !_.isEmpty( response.viewModelObjectMap ) ) {
            // There is observer in the pca0SummaryView that will update the icon and the tooltip for the non gridable expression
            newVariantRuleData.isExpressionNonGridable = true;
            variantRuleData.update( newVariantRuleData );
            pca0CommonUtils.showNotificationMessageForNonGridableExpressionsIfApplicable( nonGridableExpressionsList, response.viewModelObjectMap );
        } else {
            // There is observer in the pca0SummaryView that will update the icon and the tooltip for the non gridable expression
            newVariantRuleData.isExpressionNonGridable = false;
            variantRuleData.update( newVariantRuleData );
        }
    }

    //update the scope informations
    let scopesList = configuratorUtils.updateScopesWithExpandedScopeInfo( response, scopeInfoCopy, moduleHierarchyString );
    //add this for the config modules in order to force the update of the groups panel
    const viewModelCollection = scopesListDataProvider.getViewModelCollection();
    const loadedVMObjects = viewModelCollection.getLoadedViewModelObjects();
    if( !_.isEqual( scopesList, loadedVMObjects ) ) {
        //scopesListDataProvider.viewModelCollection.clear();
        scopesListDataProvider.update( scopesList );
    }

    //select the current set scope - this is the case when the window resizes to the vertical layout or back to horizontal
    //and there are things already selected on the scope
    scopeInfoCopy.scopesList = scopesList;
    if( scopeInfoCopy.scopesList && scopeInfoCopy.scopesList.length > 0 && fscContext.currentScope && fscContext.currentScope !== scopeInfoCopy.scopesList[ 0 ].uid ) {
        _selectScopeByUid( response, scopesListDataProvider, scopeInfoCopy, fscContext.currentScope );
    } else {
        //load first scope
        _selectScopeByUid( response, scopesListDataProvider, scopeInfoCopy );
    }

    const isfilterBoxVisible = configuratorUtils.determineIfShowFilterBox( scopesList.length, isFullScreen );
    const isSplit = _.get( response, 'responseInfo.isSplit.0' );
    return { scopesList, isfilterBoxVisible, isSplit, moduleHierarchyString };
};

/**
 * Handles scope selection change event and publish event to load variability if required
 * @param {Object} listProvider - List provider to get and set selection
 * @param {Object} selectionInfo - Uid of selected scope or group and flag to get new variability for changed group.
 * @param {Boolean} afterConfigModuleChange
 * @param {Object} fscState - Atomic Data to maintin FSC states
 */
export let handleScopeSelectionChange = ( listProvider, selectionInfo, fscState, afterConfigModuleChange, selectedTab ) => {
    let fscContext = appCtxSvc.getCtx( Pca0Constants.FSC_CONTEXT );
    let loadVariability = selectionInfo.loadScopeData;
    const currentSelectionInList = listProvider ? listProvider.selectionModel.getSelection()[ 0 ] : [];
    const isCurrentScopeEmpty = _.isEmpty( fscContext.currentScope );


    //if this is a deselection, reselect and skip all the handling, if it is a reset selection, do nothing
    //when there is a response associated with it we are on the very fist load so skip all the check for deselection code
    //also this function gets called a lot, not ideal for all the stuff happening here
    if( listProvider && _preventDeselection( listProvider ) && !selectionInfo.soaResponse ) {
        return;
    }

    //When user manually select scope
    let manualSelectedScope = undefined;
    if ( selectedTab ) {
        manualSelectedScope = selectedTab.uid;
    } else {
        manualSelectedScope = _.get( selectionInfo, 'selected.0.uid' ) ? _.get( selectionInfo, 'selected.0.uid' ) : _.get( selectionInfo, 'selectedUids.0' );
    }
    if( _.isUndefined( selectionInfo.loadScopeData ) && manualSelectedScope && !isCurrentScopeEmpty &&
        fscContext.currentScope !== manualSelectedScope ) {
        loadVariability = true;
    }

    //if this is a deselection, reselect and skip all the handling, if it is a reset selection, do nothing
    if( _.isEmpty( currentSelectionInList ) && _.get( listProvider, 'selectionModel.selectionState' ) === 'none'  && !selectionInfo.soaResponse ) {
        if( !isCurrentScopeEmpty ) {
            listProvider.selectionModel.setSelection( fscContext.currentScope );
        }
        return;
    }

    //a scopeUid comes from the selectByUid path, the dp change does not have it
    let scopeUid = !_.isUndefined( selectionInfo.scopeUid ) ? selectionInfo.scopeUid : manualSelectedScope;
    // update the state of the parent for the feature panel to adapt - only with a valid scopeID

    if( scopeUid !== fscContext.currentScope ) {
        // Shifted this inside for a Next/Previous required usecase.
        // When in guided mode, if we are in a module and select a feature, then switch to a different module and select a feature there, this function is invoked.
        // However, in this scenario, we do not want this function to be called, as we are only setting is again the scopeUid and don't want to delete activeFamilyUID as the scope is same.
        // Ideally, this function shouldn't be called in this case.
        delete fscContext.activeFamilyUID;
        delete fscContext.activeSelectedData;
    }

    fscContext.currentScope = scopeUid;
    appCtxSvc.updateCtx( Pca0Constants.FSC_CONTEXT, fscContext );

    //maria do this after after ctx update, we seem to get into an endless loop if this done before updating it
    //this is only for the path where the function is called internally and not due to an actual dp selection change!
    if(  listProvider && currentSelectionInList !== fscContext.currentScope && !_.isEmpty( fscContext.currentScope ) ) {
        listProvider.selectionModel.setSelection( fscContext.currentScope );
    } else if( listProvider && !_.isEmpty( fscContext.currentScope ) && ( loadVariability || selectionInfo.soaResponse ) ) {
        listProvider.selectionModel.setSelection( fscContext.currentScope );
    }

    // clear system selection
    const fscStateData = fscState ? fscState.getValue() : undefined;
    // Clear only when apply setting fired in manual mode
    if( selectionInfo.loadScopeData && selectionInfo.scopeUid === '' && fscContext.guidedMode === false &&
        fscStateData && fscStateData.isSwitchingFromGridToListView === false && fscStateData.savedVariant === false
        && _.isEmpty( fscContext.configurationModuleHierarchy ) ) {
        configuratorUtils.clearSystemSelectionsFromSelectionsMap( fscState );
    }

    // this triggers the cached path for the features - only trigger something if you have a scope
    if( fscContext.currentScope && ( loadVariability || selectionInfo.soaResponse ) ) {
        eventBus.publish( 'Pca0Features.scopeSelectionChanged', { currentScopeSelectionUid: fscContext.currentScope, soaResponse: selectionInfo.soaResponse } );
    }
};

/**
 * Helps to get configurator context with respective to module
 * @param {String} contextName - Name of context that we need to fetch from global ctx
 * @param {Object} configCtx - Configurator context provided by consumer apps
 * @returns {Object} VariantContext required to call VCV3 SOA
 */
export let getSelectionForVariantContext = function( contextName, configCtx ) {
    return configuratorUtils.getSelectionForVariantContext( contextName, configCtx );
};

/**
 * Depending on the use case returns default or the current perspective
 * @param {Object} variantRuleData - variantRuleData
 * @return {Object} configPerspective - fsc config  perspective
 */
export let getConfigPerspective = function( variantRuleData ) {
    return configuratorUtils.getFscConfigPerspective( variantRuleData );
};

/**
 * This API returns initialVariantRule only when selections are undefined
 *
 * @returns {String} initialVariantRule - Returns the currently active variant rule
 */
export let getActiveVariantRules = function() {
    return configuratorUtils.getFscActiveVariantRules();
};

/**
 * Get configuration mode
 * @param {Object} fscCtxName - The fsc Context Name
 * @param {Object} fscState - The fscState
 * @returns {String} configuration mode
 */
export let getConfigurationMode = function( fscCtxName, fscState ) {
    // If a variant rule is applied then open that variant rule diretly in manual mode
    let fscContext = appCtxSvc.getCtx( fscCtxName );
    let newState = { ...fscState.getValue() };
    if( configuratorUtils.getFscActiveVariantRules() !== null && !newState.flagLoadInGuidedMode ) {
        newState.isManualConfiguration = true;

        fscContext.guidedMode = false;
        appCtxSvc.updateCtx( fscCtxName, fscContext );
    }
    if( newState.flagLoadInGuidedMode ) {
        //reset the flag to its original value
        newState.flagLoadInGuidedMode = false;
    }

    !_.isEqual( newState, fscState.getValue() ) ? fscState.update( newState ) : '';
    return configuratorUtils.getConfigurationMode( fscCtxName );
};
/**
 * Return Profile Settings information
 * @returns {Object} - Returns profile settings
 */
export let getProfileSettings = function() {
    return configuratorUtils.getProfileSettingsForFsc();
};

/**
 * This API is called when we switch modes toggle manual/guided
 * This action is initiated by Pca0Features component when groups/scopes need to be updated
 * @param {Object} dp - the data provider of scopes component to update
 * @param {Object} fscState - To check updaetd stated of FSC
 * @param {Object} eventData - To check eventData
 * @param {Object} scopeInfo - scopeList added before
 * @param {Boolean} filterBox - is filter box is visible or not
 * @param {Object} selectedGroup - selectedGroup
 * @returns {Object} New scopes info
 */
export let refreshGroupsInScopeView = function( dp, fscState, eventData, scopeInfo, filterBox, selectedGroup ) {
    let newScopeInfo = {};

    newScopeInfo.scopesList = [ ...eventData.scopeInfoList ];
    let oldVMObjectsIndicatorsOnly = scopeInfo.scopesList.map( vmo => _.pick( vmo, [ 'indicators' ] ) );
    newScopeInfo.isfilterBoxVisible = scopeInfo.isfilterBoxVisible;
    if( newScopeInfo.scopesList.findIndex( scope => scope.uid === dp.selectionModel.getSelection()[ 0 ] ) === -1 ) {
        // LCS-926319: Scopes list may be empty
        let scopeUid = _.get( newScopeInfo, 'scopesList.0.uid' ) ? newScopeInfo.scopesList[ 0 ].uid : undefined;
        exports.handleScopeSelectionChange( dp, { scopeUid: scopeUid, loadScopeData: false } );
    }
    if( !fscState.isManualConfiguration ) {
        newScopeInfo.scopesList.forEach( function( scope ) {
            if( _.isUndefined( scope.indicators ) || scope.indicators.length !== 0 ) {
                scope.indicators = [];
            }
        } );
    }

    let updatedScopesList = _refreshDataProviderWithScopeInfo( dp, newScopeInfo.scopesList, oldVMObjectsIndicatorsOnly );

    newScopeInfo.scopesList = updatedScopesList;

    //we have to return here the filtered groups in case there is filtering. Also it cannot be done in json because
    //we manipulate the scopesList twice which would cause flickering
    if( scopeInfo.isfilterBoxVisible ) {
        let filterScopesResult = exports.filterScopes( filterBox, newScopeInfo, dp, selectedGroup );
        newScopeInfo.scopesList = filterScopesResult.scopesList;
        newScopeInfo.fullScopesListCopy = filterScopesResult.fullScopesListCopy;
    }
    return { newScopeInfo, fetchActiveSettings: false, filterBox: filterBox };
};

/**
 * Sets the state following a mode change
 * @param {Object} response - response
 * @param {Object} fscState - Atomic data to maintain state of application
 */
export let renderToggleMode = function( response, fscState ) {
    // Hide Toggle mode if required minimum platform version is not greater than or equal to 11.4
    // We'll hold this information in variantConfigContext in appcontext so that main view where toggle
    // is displayed can access this.

    // Update application context
    const context = appCtxSvc.getCtx( Pca0Constants.FSC_CONTEXT );
    if( fscState && fscState.update && ( context.guidedMode === true || context.guidedMode === undefined ) ) {
        let newState = { ...fscState.getValue() };
        // it is initialized to false because we land to the configuration panel in guided mode.
        newState.isManualConfiguration = false;
        fscState.update( newState );
    }
};

/**
 * Reset isSwitchingFromGridToListView flag when configuration view is switched from grid to list view
 * @param {Object} fscState - The atomic data for fscState
 */
export let resetIsSwitchingFromGridToListViewFlag = function( fscState ) {
    if( fscState && fscState.update ) {
        let newState = { ...fscState.value };
        //do not trigger unnecessary updates
        if( newState.isSwitchingFromGridToListView ) {
            newState.isSwitchingFromGridToListView = false;
            fscState.update( newState );
        }
    }
};

/**
 * Returns the switchingToGuidedMode flag
 * @returns {string} - flag as string
 */
export let getSwitchingToGuidedMode = function() {
    var context = appCtxSvc.getCtx( Pca0Constants.FSC_CONTEXT );
    if( context && context.switchingToGuidedMode ) {
        return 'true';
    }
    return 'false';
};

/**
 * Get previous scope, given input scope UID.
 * If top of list is reached, get last element
 * @param {String} groupUID - input group UID, next to be found starting from it
 * @param {Object} scopes - The atomic data for scopes
 * @returns {String} next group UID
 */
export let getPreviousScope = function( groupUID, scopes ) {
    let newScopes = [ ...scopes.scopesList ];
    let prevIndex = _.findIndex( newScopes, function( scope ) {
        return scope.uid === groupUID;
    } ) - 1;
    if( prevIndex <= -1 ) {
        prevIndex = newScopes.length - 1;
    }
    return newScopes[ prevIndex ].uid;
};

/**
 * Get next scope, given input scope UID.
 * If end of list is reached, get first element
 * @param {String} groupUID - input group UID, next to be found starting from it
 * @param {Object} scopes - The atomic data for scopes
 * @returns {String} next group UID
 */
export let getNextScope = function( groupUID, scopes ) {
    let newScopes = [ ...scopes.scopesList ];
    let nextIndex = _.findIndex( newScopes, function( scope ) {
        return scope.uid === groupUID;
    } ) + 1;
    if( nextIndex >= newScopes.length ) {
        nextIndex = 0;
    }
    return newScopes[ nextIndex ].uid;
};

/**
 * Reset resetVariantState after variant gets saved or unloaded
 * @param {Object} fscState - The atomic data for fscState
 */
export let resetVariantState = function( fscState ) {
    if( fscState && fscState.update ) {
        let newState = { ...fscState.value };
        //do not trigger unnecessary updates
        if( newState.savedVariant || newState.unloadedVariant ) {
            newState.savedVariant = false;
            newState.unloadedVariant = false;
            fscState.update( newState );
        }
    }
};

/**
 * Reset the Layout Resize flag after the scopes mounts and loads
 * We need this flag to be able to trigger the scopes mount actions but stay on current selected group
 * and skip actions meant for laod/unload SVR's.
 * @param {Object} fscState - The atomic data for fscState
 */
export let resetLayoutResize = function( fscState ) {
    let newState = { ...fscState.value };
    if( newState.isLayoutResize === true ) {
        newState.isLayoutResize = false;
        fscState.update( newState );
    }
};

/**
 * Convert selected expression json object to selected expression json string array.
 * for ex.
 * {
 * objectUid1:  [ ConfigExprSet: [] ],
 * objectUid2: [ ConfigExprSet: [] ],
 * objectUid3: [ ConfigExprSet: [] ]
 * }
 * will be converted to
 *
 * [
 * { objectUid1: [ ConfigExprSet: [] ] },
 * { objectUid2: [ ConfigExprSet: [] ] },
 * { objectUid3: [ ConfigExprSet: [] ] }
 * ]
 * @param {Object} selectedExpressions - selected expression json object
 * @returns {Array} Array of json string of selected expressions.
 */
export let convertSelectedExpressionJsonObjectToString = function( selectedExpressions ) {
    return configuratorUtils.convertSelectedExpressionJsonObjectToString( selectedExpressions );
};

/**
 * Updates the  Violation Icon on the groups
 * @param {Object} dataProvider - the data provider to update
 * @param {Object} scopes - The atomic data for scopes
 * @param {Object} violationLabels - the  violation labels from the last response parsing
 * @returns {Object} New scopes list
 */
export let updateViolationIcon = function( dataProvider, scopes, violationLabels ) {
    let newScopes = { ...scopes };
    let vmObjectsIndicatorsOnly =  _.cloneDeep( scopes.scopesList.map( vmo => _.pick( vmo, [ 'indicators' ] ) ) );
    let viewModelCollection = dataProvider.getViewModelCollection();
    const loadedVMObjects = [ ...viewModelCollection.getLoadedViewModelObjects() ];

    if( newScopes ) {
        //update path: when the config module gets changed, the entire groups list
        //gets reloaded and we'll have to set the violations as before (from the last response parsing)
        if( !_.isEmpty( violationLabels ) ) {
            configuratorUtils.parseResponseAndExtractViolations( violationLabels, undefined, newScopes );
            _refreshDataProviderWithScopeInfo( dataProvider, newScopes.scopesList, vmObjectsIndicatorsOnly );
        } else {
            //former clear violations path
            let newVMObjects = [];
            newScopes.scopesList.forEach( function( scope, index ) {
                const loadedVMO = { ...loadedVMObjects[ index ] };
                //update the loaded objects
                if( loadedVMO ) {
                    _.set( loadedVMO, 'indicators', scope.indicators );
                    _.set( scope, 'indicators', scope.indicators );
                    _.set( loadedVMO, 'iconId', _.get( scope, 'indicators.0.image' ) );
                    // Delete all violation icons from scope
                    _.remove( scope.indicators, {
                        type: 'violation'
                    } );
                }
                newVMObjects.push( loadedVMO );
            } );

            //do not unnecessarily update the dp if it's already clear
            _refreshIndicatorsInDataProvider( dataProvider, vmObjectsIndicatorsOnly, newVMObjects );
        }
    }
    return newScopes;
};

/**
 * Get Filter data for the scopes
 *
 * @param {Object} filter the filter String
 * @param {Object} scopeInfo - scope list VM data
 * @param {Object} listProvider - List provider to set selection
 * @param {String} selectedGroup - Preveious selected scope value
 * @return {Object} the filter data
 */
export let filterScopes = function( filter, scopeInfo, listProvider, selectedGroup ) {
    let scopesList = [];
    let filteredScopesList = [];
    let fullScopesListCopy = scopeInfo.fullScopesListCopy ? scopeInfo.fullScopesListCopy : scopeInfo.scopesList;
    scopesList = [ ...fullScopesListCopy ];
    let filterString = filter.dbValue;
    filter.prevDisplayValues[ 0 ] = filterString;

    let isValidStr = /\d/;
    if( !filterString ) {
        filterString = '*';
        scopesList = fullScopesListCopy; //revert to original
        fullScopesListCopy = undefined;
    }
    if( filterString && !isValidStr.test( filterString ) ) {
        var filterStr = function( fil ) {
            var hasWildcardChar = /[%*]/g;

            if( hasWildcardChar.test( filterString ) ) {
                var wildcrdRegex = new RegExp( filterString.replace( /[%*]/ig, '.*' ), 'ig' );
                if( wildcrdRegex.test( fil.cellHeader1 ) ) {
                    return fil;
                }
            } else if( fil.cellHeader1.toLowerCase().indexOf( filterString.toLowerCase() ) > -1 ) {
                return fil;
            }
        };
        filteredScopesList = scopesList.filter( filterStr );
    }
    // LCS-738746 - Group selection issue when filter is applied
    // Set selection on previous selected group
    let selGroup = _.find( scopesList, { uid: selectedGroup } );
    if( selGroup && listProvider.selectionModel.getSelection()[0] !== selectedGroup ) {
        listProvider.selectionModel.setSelection( selGroup );
    }
    listProvider.update( filteredScopesList );
    return { scopesList: filteredScopesList, isfilterBoxVisible: scopeInfo.isfilterBoxVisible, isSplit: scopeInfo.isSplit, fullScopesListCopy: fullScopesListCopy };
};

/**
 * Resets currentScope after variant gets saved or unloaded
 * @return {Boolean} true to set the afterConfigModuleChange
 */
export let clearCurrentScope = function( selectionModel ) {
    appCtxSvc.updatePartialCtx( Pca0Constants.FSC_CONTEXT + '.currentScope', '' );
    selectionModel.selectNone();
    return true;
};
/**
 * Updates and returns the configurationModuleHierarchy string needed for the call
 * it returns an empty string if the moduleHierarchy is undefined, as expected by the server api
 * @param {String} cfgModuleHierarchy the current ModuleHierarchy
 * @return {Object} updated cfgModuleHierarchy string
 */
export let getConfigurationModuleHierarchy = function( cfgModuleHierarchy ) {
    let configurationModuleHierarchy = '';
    if( cfgModuleHierarchy ) {
        configurationModuleHierarchy = cfgModuleHierarchy;
    }
    //save it on the fsc context for the feature calls:
    appCtxSvc.updatePartialCtx( Pca0Constants.FSC_CONTEXT + '.configurationModuleHierarchy', configurationModuleHierarchy );
    return configurationModuleHierarchy;
};

/**
 * This function updates the dp with the scopes info
 * @param {Object} dp - data provider
 * @param {Object} scopesList - scopesList
 */
export let updateDataProviderWithNewScopeInfo = function( dp, scopesList ) {
    dp.viewModelCollection.clear();
    dp.update( scopesList );
    if( scopesList.length > 0 ) {
        dp.selectionModel.setSelection( scopesList[ 0 ] );
    }
};

/**
 * Select group on scopes DataProvider
 * Get current Group selection and setSelection if different
 * @param {UwDataProvider} dataProvider Scopes Data Provider
 * @param {Object} scopeUID Navigation Target Scope
 */
export let selectScope = function( dataProvider, scopeUID ) {
    let vmc = dataProvider.viewModelCollection;
    let curSelection = dataProvider.selectionModel.getSelection();
    //don't set the same selection again
    if( _.get( curSelection, '0' ) === scopeUID ) {
        return;
    }
    let index = vmc.findViewModelObjectById( scopeUID );
    //if the currentSelection reset, go back to first one
    if( index < 0 ) {
        index = 0;
    }
    var vmo = vmc.getViewModelObject( index );
    if( vmo ) {
        //update the data provider with new selection
        dataProvider.selectionModel.setSelection( vmo );
    }
};

/**
 * This function returns the input scope for the soa call to retrieve the groups + expanded group for the features panel
 * In case of prev/next navigation this is the scope saved on context after the getIncompleteFamilies soa call, in case we are not after a mod change
 * we'll use the scopeSelectionUid
 * @param {Boolean} afterModChange flag
 * @return {String} updated scopeUid for the soa call input
 */
export let getInputScope = function( afterModChange ) {
    let ret = '';
    const context = appCtxSvc.getCtx( Pca0Constants.FSC_CONTEXT );
    let scopeSelectionUid = context.currentScope;

    //this is the previous next path where we need to update the scope selection as well
    if( afterModChange && _.get( context, 'moduleChangedByNextPreviousRequired' ) &&  _.get( context, 'navigateTo.groupUid' ) ) {
        ret = context.navigateTo.groupUid;
    }  else if( !afterModChange && scopeSelectionUid ) {
        ret = scopeSelectionUid;
    }
    return ret;
};

/**
 * Returns the cleared filterbox
 * @param {Object} filterBox - the filterBox
 * @returns {Object} the cleared filterbox
 */
export const clearFilter = ( filterBox ) => {
    filterBox.dbValue = undefined;
    filterBox.uiValue = '';
    return filterBox;
};

/**
 * Get the property policy for the SOA variantConfigurationView
 * @returns {Object} The property policy
 */
export const getPropertyPolicyForVCV = ( ) => {
    return configuratorUtils.getPropertyPolicy( 'variantConfigurationView' );
};

export default exports = {
    getConfigurationData,
    getScopesData,
    handleScopeSelectionChange,
    getSelectionForVariantContext,
    getActiveVariantRules,
    getConfigurationMode,
    getProfileSettings,
    refreshGroupsInScopeView,
    renderToggleMode,
    resetIsSwitchingFromGridToListViewFlag,
    getSwitchingToGuidedMode,
    getPreviousScope,
    getNextScope,
    convertSelectedExpressionJsonObjectToString,
    getConfigPerspective,
    resetVariantState,
    resetLayoutResize,
    updateViolationIcon,
    filterScopes,
    clearCurrentScope,
    getConfigurationModuleHierarchy,
    updateDataProviderWithNewScopeInfo,
    selectScope,
    getInputScope,
    clearFilter,
    getPropertyPolicyForVCV
};
