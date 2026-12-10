// Copyright (c) 2022 Siemens

/**
 * @module js/pca0VariantRuleService
 */
import appCtxSvc from 'js/appCtxService';
import eventBus from 'js/eventBus';
import pca0ConfiguratorExplorerCommonUtils from 'js/pca0ConfiguratorExplorerCommonUtils';
import { constants as veConstants } from 'js/pca0VariabilityExplorerConstants';
import configuratorUtils from 'js/configuratorUtils';
import _ from 'lodash';

/**
 * Filter out only the selected objects in PWA
 * @param {Object} selectedObjects selected/unselected objects in PWA
 * @returns {Array} filteredSelectedObjects
 */
let _filterSelectedObjects = ( selectedObjects )=>{
    if( selectedObjects ) {
        let filteredSelectedObjects = selectedObjects.filter( selectedObject => selectedObject.selected === true );
        return filteredSelectedObjects.length > 0 ? filteredSelectedObjects : undefined;
    }
    return undefined;
};

/**
 *   Export APIs section starts
 */
let exports = {};

/**
 * Clean up context data on unMount
 */
export let cleanupData = function() {
    let configuratorCtx = { ..._.get( appCtxSvc, 'ctx.' + veConstants.CONFIG_CONTEXT_KEY ) };
    if( configuratorCtx ) {
        delete configuratorCtx.disableRevRuleOnConfigPerspective;
        appCtxSvc.updateCtx( veConstants.CONFIG_CONTEXT_KEY, configuratorCtx );
    }
};

/**
 * Get Search Criteria as input for performSearchViewModel5 SOA
 * @param {string} lastLoadedVariantUid This is the last loaded variant uid
 * @returns {Object} searchCriteria
 */
export let getSearchCriteria = function( lastLoadedVariantUid ) {
    const configuratorCtx = { ..._.get( appCtxSvc, 'ctx.' + veConstants.CONFIG_CONTEXT_KEY ) };
    // This SOA requires revision rule name so we are using dbValue of revision rule name which always comes in english
    const revisionRule = configuratorCtx.configPerspective.revisionRuleDBName;
    return {
        Name: '*',
        configuratorContext: pca0ConfiguratorExplorerCommonUtils.getConfiguratorContextUID(),
        revisionRule: revisionRule,
        // "useImanRelation" flag will be used in server to decide whether to use saved search query or use GRM api to get variant rules.
        // This flag is temporary to fix LCS-988601. It will be removed once we restructure saved variants search input.
        // We are using this flag here only, as we are not mentioning anywhere in variants tab the way we are fetching variant rules.
        // And If we use saved query to get variants tab it will give results only if the variant names are localized or in english locale
        // But we want to show it in all locales without localization.
        useImanRelation: 'true',
        uidOfLastRule : lastLoadedVariantUid
    };
};

/**
 * Get updated column configuration, disabling sorting and filtering for specified columns
 * @param {Object} response SOA response containing columConfig
 * @param {Array} columnsToDisableSort List of columns that do not support sorting
 * @param {Array} columnsToDisableFilter List of columns that do not support filtering
 * @returns {Object} Updated column configuration
 */
export let getColumnConfig = function( response, columnsToDisableSort, columnsToDisableFilter ) {
    return pca0ConfiguratorExplorerCommonUtils.getColumnConfig( response, columnsToDisableSort, columnsToDisableFilter );
};

/**
 * update XRT context with latest selection and populate sync object (selected Variant Rules)
 * @param {Object} subPanelContext subPanel context
 * @param {Boolean} isVCVOpenedFromConfigurator flag to identify if the FSC is opened from Variants tab
 */
export let updateXrtContextAndPopulateSyncObject = function( subPanelContext, isVCVOpenedFromConfigurator ) {
    // Update XRT context with PWA selection
    pca0ConfiguratorExplorerCommonUtils.updateXrtContext( subPanelContext );

    // Populate selection object with configurator context
    let configuratorCtx = { ..._.get( appCtxSvc, 'ctx.' + veConstants.CONFIG_CONTEXT_KEY ) };
    if( !_.isEmpty( configuratorCtx ) ) {
        Object.assign( configuratorCtx, {
            variantRuleData: {
                selectedObjects: _filterSelectedObjects( subPanelContext.selection ),
                isVCVOpenedFromConfigurator: isVCVOpenedFromConfigurator
            }
        } );
        appCtxSvc.updateCtx( veConstants.CONFIG_CONTEXT_KEY, configuratorCtx );
    }
};

/**
 * Initialize Component
 * Set disableRevRuleOnConfigPerspective flag on context
 * (NOTE: We don't want to call setProperties if user changes revision rule on Variants tab)
 */
export let initComponent = function() {
    let configuratorCtx = { ..._.get( appCtxSvc, 'ctx.' + veConstants.CONFIG_CONTEXT_KEY ) };
    if( configuratorCtx && !_.isUndefined( configuratorCtx.appliedSettings ) ) {
        _.merge( configuratorCtx, { disableRevRuleOnConfigPerspective: true } );
        appCtxSvc.updateCtx( veConstants.CONFIG_CONTEXT_KEY, configuratorCtx );
        const revisionRule = _.get( configuratorCtx, 'appliedSettings.configSettings.props.pca0RevisionRule' );
        const revisionRuleData = {
            appliedRevisionRule: revisionRule,
            contextKey: veConstants.CONFIG_CONTEXT_KEY
        };
        eventBus.publish( 'Pca0FilterCriteriaSettings.refreshRevisionRuleContent', revisionRuleData );
    }
};

/**
 * This function either switches to the Variant Configuration tab or refreshes it.
 * @param {Object} subLocationState - The current state of the sub-location.
 */
export const switchToOrRefreshVariantConfigTab = ( subLocationState ) => {
    // Change view mode to table with summary only if it is present in some other pane ( Single Pane Layout ) currently
    pca0ConfiguratorExplorerCommonUtils.changeViewModeInConfiguratorContext( subLocationState, 'Awp0LeftRightLayout' );
    // Clone the subLocationState object to avoid modifying the original object
    const updatedSubLocationState = { ...subLocationState.getValue() };

    // If the current active tab is not the Variant Configuration tab, switch to that tab
    if ( updatedSubLocationState.secondaryActiveTabId !== 'Pca0VariantConfiguration' && subLocationState.update ) {
        updatedSubLocationState.secondaryActiveTabId = 'Pca0VariantConfiguration';
        subLocationState.update( updatedSubLocationState );

    // If the current active tab is the Variant Configuration tab, reload the tab by publishing a 'reloadConfirmed' event
    } else if ( updatedSubLocationState.secondaryActiveTabId === 'Pca0VariantConfiguration' ) {
        // It is empty event data because No Variant Rule is to be currently active.
        eventBus.publish( 'Pca0FullScreenConfiguration.reloadConfirmed', {} );
    }
};

/**
 * Get last object from JSON
 * @param {Object} response to get last uid from searchResult
 * @returns {string} returns uid as string from jsonstring
 */
export const getLastUid = ( response ) => {
    return pca0ConfiguratorExplorerCommonUtils.getLastUid( response );
};

/**
 * Get the property policy for the SOA performSearchViewModel
 * @returns {Object} The property policy
 */
export const getPropertyPolicyForPerformSearch = ( ) => {
    return configuratorUtils.getPropertyPolicy( 'performSearchViewModel' );
};

export default exports = {
    cleanupData,
    getSearchCriteria,
    getColumnConfig,
    updateXrtContextAndPopulateSyncObject,
    initComponent,
    switchToOrRefreshVariantConfigTab,
    getLastUid,
    getPropertyPolicyForPerformSearch
};
