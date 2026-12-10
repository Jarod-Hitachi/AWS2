// Copyright (c) 2022 Siemens

/**
 * @module js/aceStructureConfigurationService
 */
import aceRestoreBWCStateService from 'js/aceRestoreBWCStateService';
import appCtxSvc from 'js/appCtxService';
import aceUpdatePwaDisplayService from 'js/aceUpdatePwaDisplayService';
import occmgmtUtils from 'js/occmgmtUtils';
import _ from 'lodash';
import eventBus from 'js/eventBus';

var exports = {};

// configurationContext is an object that holds various configuration details
// such as revision rule, variant rule information, effectivity information, and partition scheme.
//This context is used to manage and apply specific configurations to a product revision.
export let configurationContext = {
    revisionRuleUid: '',
    variantRuleUid: '',
    effectivityInfo:{
        endItemUid:'',
        endDate:'',
        dateEffectivity: '',
        unitEffectivity: ''
    },
    partitionSchemeUid: ''
};

export let updatedbValue = function( input ) {
    return input === true || input === 'true';
};
export let updateConfiguration = function( occContext ) {
    if( occContext && occContext.configContext && !occContext.skipReloadOnConfigParamChange && !_.isEmpty( occContext.configContext ) ) {
        eventBus.publish( 'configurationChangeStarted' );
        if( !_.isUndefined( occContext.currentState ) && !aceRestoreBWCStateService.isProductInteracted( occContext.currentState.uid ) ) {
            aceRestoreBWCStateService.processProductInteraction( occContext ).then( function( ) {
                ///control will come here when resetUserWorkingContextState is complete
                aceUpdatePwaDisplayService.resetPwaContents( { viewToReset: occContext.viewKey }, occContext );
            } );
        } else{
            aceUpdatePwaDisplayService.resetPwaContents( { viewToReset: occContext.viewKey }, occContext );
        }
    }
};

export let resetTreeOnConfigChange = function( configChangeVal, occContext ) {
    if( configChangeVal && !occContext.skipReloadOnConfigParamChange ) {
        eventBus.publish( 'configurationChangeStarted' );
        if( !_.isUndefined( occContext.currentState ) && !aceRestoreBWCStateService.isProductInteracted( occContext.currentState.uid ) ) {
            aceRestoreBWCStateService.processProductInteraction( occContext ).then( function( ) {
                ///control will come here when resetUserWorkingContextState is complete
                occmgmtUtils.resetTreeDisplayWithProvidedInput( '', configChangeVal, occContext );
            } );
        } else{
            occmgmtUtils.resetTreeDisplayWithProvidedInput( '', configChangeVal, occContext );
        }
    }else{
        occmgmtUtils.updateValueOnCtxOrState( '', configChangeVal, occContext );
    }
};

/**
  * Populate the contextKeyObject on data object from viewModel.
  *
  * @param {Object} data - The 'data' object from viewModel
  * @returns {Object} The 'data' object from viewModel
  */
export let populateContextKey = function( data ) {
    if( data.subPanelContext ) {
        if( _.get( data, 'subPanelContext.configurationInPanel' ) ) {
            const contextKeyObject = appCtxSvc.getCtx( 'aceActiveContext.context' );
            const contextKey = 'aceActiveContext.context';
            const viewKey = appCtxSvc.getCtx( 'aceActiveContext.key' );
            return { contextKeyObject, contextKey, viewKey };
        } else if( _.get( data, 'subPanelContext.provider.contextKey' ) ) {
            const contextKeyObject = appCtxSvc.getCtx( data.subPanelContext.provider.contextKey );
            const contextKey = data.subPanelContext.provider.contextKey;
            const viewKey = data.subPanelContext.provider.contextKey;
            return { contextKeyObject, contextKey, viewKey };
        }
    }
    const contextKeyObject = appCtxSvc.getCtx( 'aceActiveContext.context' );
    const contextKey = 'aceActiveContext.context';
    const viewKey = appCtxSvc.getCtx( 'aceActiveContext.key' );
    return { contextKeyObject, contextKey, viewKey };
};

/**
  * Get the data object from viewModel.
  *
  * @param {Object} data - The 'data' object from viewModel
  * @returns {Object} The 'data' object from viewModel
  */
export let getViewModelData = function( data ) {
    return data;
};

/**
  * Get the correct provider name.
  *
  * @param {Object} providerName - The input 'provider name'
  * @returns {Object} The 'provider name' with correct prefix
  */
export let getProviderName = function( providerName ) {
    var prefix = 'Fnd0';
    return prefix + providerName;
};

/* Function to change the configuration on a product.
*
* @published
* @param {Object} subPanelContext - Current UI page/sublocation information passed down from parent component.
* @param {Object} configurationContext - Object containing the configuration information.
*
*/
export let applyConfiguration = function( subPanelContext, configurationContext ) {
    // Initialize the value object with a configurationContext property.
    let value = {
        configContext: {}
    };
    if( !subPanelContext.occContext ) {
        throw 'Required atomic data is not defined.';
    }
    // Set the revision rule UID if provided.
    if( configurationContext.revisionRuleUid && configurationContext.revisionRuleUid !== '' ) {
        value.configContext.r_uid = configurationContext.revisionRuleUid;
    }
    // Set the variant rule UID if provided
    if( configurationContext.variantRuleUid && configurationContext.variantRuleUid !== '' ) {
        value.configContext.var_uids = [ configurationContext.variantRuleUid ];
    }
    // Set the end item UID if provided.
    if( configurationContext.effectivityInfo.endItemUid && configurationContext.effectivityInfo.endItemUid !== '' ) {
        value.configContext.ei_uid = configurationContext.effectivityInfo.endItemUid;
    }
    // Set the unit effectivity if provided.
    if( configurationContext.effectivityInfo.unitEffectivity && configurationContext.effectivityInfo.unitEffectivity !== '' ) {
        value.configContext.ue = configurationContext.effectivityInfo.unitEffectivity;
    }
    // Set the date effectivity if provided.
    if( configurationContext.effectivityInfo.dateEffectivity && configurationContext.effectivityInfo.dateEffectivity !== '' ) {
        value.configContext.de = configurationContext.effectivityInfo.dateEffectivity;
    }
    // Set the partition scheme if provided.
    if( configurationContext.partitionSchemeUid && configurationContext.partitionSchemeUid !== '' ) {
        value.configContext.org_uid = configurationContext.partitionSchemeUid;
    }
    occmgmtUtils.updateValueOnCtxOrState( '', value, subPanelContext.occContext );
};

export default exports = {
    populateContextKey,
    getViewModelData,
    updateConfiguration,
    resetTreeOnConfigChange,
    getProviderName,
    updatedbValue,
    configurationContext,
    applyConfiguration
};
