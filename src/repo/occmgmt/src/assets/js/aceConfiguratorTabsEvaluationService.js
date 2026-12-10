// Copyright (c) 2022 Siemens

/**
 * @module js/aceConfiguratorTabsEvaluationService
 */
import appCtxSvc from 'js/appCtxService';
import cdm from 'soa/kernel/clientDataModel';
import eventBus from 'js/eventBus';
import _ from 'lodash';
import occmgmtStateHandler from 'js/occurrenceManagementStateHandler';
import occmgmtUtils from 'js/occmgmtUtils';

var exports = {};
var _onLoadingOfACESubLocationEventListener = null;

/**
 * Evaluate the visibility of "Variant Conditions" tab for EBOM
 * @param {Array} selectedObjs The selected objects collection
 * @param {Object} occContextValue Context passed to ACE sub-location
 * @returns {boolean} true if Variant Condition Authoring tab is visible and false otherwise
 */
export let evaluateVariantConditionsTabVisibilityOnSelection = function( selectedObjs, occContextValue ) {
    let isVariantConditionTabVisible = true; //set default as true
    if ( !selectedObjs ) {   return isVariantConditionTabVisible; }

    // retrieve the product uid for comparison
    let productUid = _.get( occContextValue, 'currentState.t_uid' );
    //Validate "Variant Conditions" tab visibility, if selected objects are valid Part types
    for( var i = 0; i < selectedObjs.length; i++ ) {
        // Start - EBOM Specific evaluation
        if( occContextValue && ( occContextValue.supportedFeatures.Awb0PartStructureFeature || occContextValue.supportedFeatures.ProductEBOMFeature ) ) {
            if( selectedObjs[ i ].props && selectedObjs[ i ].props.awb0Parent ) {
                var parent = cdm.getObject( selectedObjs[ i ].props.awb0Parent.dbValues[ 0 ] );
                if( parent && parent.props && parent.props.awb0AssemblyIndicator ) {
                    var assemblyIndicator = parent.props.awb0AssemblyIndicator.dbValues[ 0 ];
                    // VCA is supported for only if Parent is "Configurable Assembly"
                    if( assemblyIndicator === 'Fixed Assembly' ) {
                        // Invalid Selection
                        isVariantConditionTabVisible = false;
                        break;
                    }
                }
            }
        }
        // End - EBOM Specific evaluation

        // get the current selection uid from list
        const selectedUid = selectedObjs[i].uid;
        // if root node is present in selection list, the Variant Conditions tab should not be visible
        // MultiBOM tab shows multiple products check for root node is in the selection list by inspecting awb0Parent property
        if( selectedObjs[ i ] && selectedObjs[ i ].props && selectedObjs[ i ].props.awb0Parent && !selectedObjs[ i ].props.awb0Parent.dbValues[ 0 ] ) {
            isVariantConditionTabVisible = false;
            break;
        }
        // Check for product context of each selection and hide the Variant Conditions tab if any of product context does not support Awb0SupportsVariantConditionAuthoring
        let pciForselectedObj = cdm.getObject( occmgmtUtils.getProductContextForProvidedObject( selectedObjs[ i ], occContextValue ) );
        if( pciForselectedObj ) {
            let supportedFeatures = occmgmtStateHandler.getSupportedFeaturesFromPCI( pciForselectedObj );
            if( Object.entries( supportedFeatures ).length && supportedFeatures.Awb0SupportsVariantConditionAuthoring === undefined ) {
                isVariantConditionTabVisible = false;
                break;
            }
        }
        if( productUid === selectedUid ) {
            // Invalid Selection
            isVariantConditionTabVisible = false;
            break;
        }

        //start- parameter specific evaluation
        var parameterSupportedParentType = appCtxSvc.ctx.preferences.PLE_MeasurableAttrParentObjectTypes;
        if( selectedObjs[ i ].props && selectedObjs[ i ].props.awb0UnderlyingObject ) {
            var parentAdpObj = cdm.getObject( selectedObjs[ i ].props.awb0UnderlyingObject.dbValues[ 0 ] );
            var isParameterSupported = _.find( parameterSupportedParentType, function( allowedParentType ) {
                if( parentAdpObj.modelType.typeHierarchyArray.indexOf( allowedParentType ) > -1 ) {
                    return true;
                }
            } );

            //hide OOTB variant tab in case of parameter supported objects
            if( isParameterSupported ) {
                isVariantConditionTabVisible = false;
                break;
            }
        }


        //End - parameter specific evaluation
    }

    return isVariantConditionTabVisible;
};

/**
 * Evaluate the visibility of "Variant Conditions" tab
 * @param {Array} selectedObjs The selected objects collection
 * @param {Object} occContextValue Context passed to ACE sub-location
 * @returns {boolean} true if Variant Condition Authoring tab is visible and false otherwise
 */
let _evaluateVariantConditionsTabVisibility = function( selectedObjs, occContextValue ) {
    let supportsVCA = occContextValue.supportedFeatures && occContextValue.supportedFeatures.Awb0SupportsVariantConditionAuthoring;
    return supportsVCA && !_.get( appCtxSvc, 'ctx.splitView.mode' ) && evaluateVariantConditionsTabVisibilityOnSelection( selectedObjs, occContextValue );
};

/**
 * Evaluate the visibility of "Variant Configuration" tab
 * @returns {boolean} true if Variant Configuration tab is visible and false otherwise
 */
let _evaluateVariantConfigurationTabVisibility = function( occContextValue ) {
    return occContextValue.supportedFeatures && occContextValue.supportedFeatures.Awb0SupportsFullScreenVariantConfiguration && !_.get( appCtxSvc, 'ctx.splitView.mode' );
};

/**
   *
  * Evaluate the visibility of Configurator tabs
  * @param {Array} selectedObjs The selected objects collection
  * @param {Object} occContextValue Context passed to ACE sub-location
   */
export let evaluateConfiguratorTabsVisibility = function( selectedObjs, occContextValue, skipUpdate ) {
    let configuratorViewsDisplayContext = {
        showVariantConditionsView : _evaluateVariantConditionsTabVisibility( selectedObjs, occContextValue ),
        showVariantConfigurationView : _evaluateVariantConfigurationTabVisibility( occContextValue )
    };

    if ( skipUpdate === true ) {
        return configuratorViewsDisplayContext;
    }

    appCtxSvc.updatePartialCtx( 'configuratorViewsDisplayContext', configuratorViewsDisplayContext );
    // Enable sub ace applications to provide there own visibility for Configurator tabs in ACE
    eventBus.publish( 'ace.evaluateConfiguratorTabsVisibility', { selections: selectedObjs, occContext : occContextValue } );
};

/**
 * Initialize the configurator tab evaluation service
 */
export let initialize = function() {
    _onLoadingOfACESubLocationEventListener = eventBus.subscribe( 'occDataLoadedEvent', eventData => {
        if( eventData.dataProviderActionType === 'initializeAction' ) {
            evaluateConfiguratorTabsVisibility( _.get( eventData, 'scope.subPanelContext.occContext.pwaSelection' ), _.get( eventData, 'scope.subPanelContext.occContext' ) );
        }
    } );
};

/**
 * Destroy and unsubscribe configurator tab evaluation service
 */
export let destroy = function() {
    eventBus.unsubscribe( _onLoadingOfACESubLocationEventListener );
    appCtxSvc.updatePartialCtx( 'configuratorViewsDisplayContext', {
        showVariantConditionsView : false,
        showVariantConfigurationView : false
    } );
    appCtxSvc.updatePartialCtx( 'solutionVariantViewsDisplayContext', {
        showSolutionVariantsView : false
    } );
};

export default exports = {
    evaluateVariantConditionsTabVisibilityOnSelection,
    evaluateConfiguratorTabsVisibility,
    initialize,
    destroy
};
