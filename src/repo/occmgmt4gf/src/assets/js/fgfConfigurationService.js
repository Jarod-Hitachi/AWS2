// Copyright (c) 2022 Siemens

/**
 * A service that manages the 4G specific sections displayed in the ACE configuration panel.<br>
 * Note: This module does not return an API object. The API is only available when the service defined this module is
 * injected by AngularJS.
 *
 * @module js/fgfConfigurationService
 */
import AwStateService from 'js/awStateService';
import appCtxSvc from 'js/appCtxService';
import apsCoreSvc from 'js/apsEffectivityAuthoringService';
import apsEffIntentSvc from 'js/apsEffectivityIntentService';
import localeSvc from 'js/localeService';
import uwPropertyService from 'js/uwPropertyService';
import omStateHandler from 'js/occurrenceManagementStateHandler';
import cdm from 'soa/kernel/clientDataModel';
import tcVmoSvc from 'js/tcViewModelObjectService';
import showObjectCmdHandler from 'js/showObjectCommandHandler';
import occmgmtUtils from 'js/occmgmtUtils';
import occmgmtSplitViewUpdateService from 'js/occmgmtSplitViewUpdateService';
import eventBus from 'js/eventBus';
import ApsEffectivityValidationService from 'js/apsEffectivityValidationService';
import _ from 'lodash';
import occmgmtTTDataService from 'js/aceTreeTableDataService';
import cdmSvc from 'soa/kernel/clientDataModel';
import aceViewModelTreeNodeCreateService from 'js/aceViewModelTreeNodeCreateService';

var exports = {};

/**
 * Checks if the selections in the PWA are valid Awb0ConditionalElement type of objects.
 *
 * @return {Boolean} true: if supported; false otherwise
 */
export let checkValidConditionalElementSelectionsInPWA = function( occContext ) {
    var valid = true;
    var PCIs = [];
    //Get currently selected elements and make sure they are all conditional elements
    var selections = occContext.pwaSelection;

    if ( selections && selections.length > 0 && occContext.currentState.c_uid ) {
        for ( var i = 0; i < selections.length; i++ ) {
            var selectedObject = selections[i];

            //In Case of Tree mode selected object is ViewModelTreeNode which does not have the modelType information
            //some time so better to load the model object from client meta model before further processing
            selectedObject = cdm.getObject( selectedObject.uid );

            //TODO: remove check for subset element when ACE starts putting ONLY PWA selections into appCtx
            if ( selectedObject !== null &&
                selectedObject.modelType &&
                ( selectedObject.modelType.typeHierarchyArray.indexOf( 'Fgd0DesignSubsetElement' ) !== -1 || selectedObject.modelType.typeHierarchyArray
                    .indexOf( 'Awb0ConditionalElement' ) === -1 ) ) {
                valid = false;
                break;
            }

            var PCI = occmgmtUtils.getProductContextForProvidedObject( selectedObject, occContext );
            if ( PCI ) {
                PCIs.push( PCI );
            }
        }
        // make sure selections are not in more than one subset
        PCIs = _.uniq( PCIs );
        if ( PCIs.length > 1 ) {
            valid = false;
        }
    } else {
        valid = false;
    }
    return valid;
};

/**
 * Create and get a view model property based on the current effectivity property stored on product context
 * info.
 *
 * @param {Object} productContextInfo: currently active PCI
 * @param {String} effectivityFeature : Effectivity feature currently processing.
 * @param {String} isAllFeatureActive: True if the All effectivity feature is active, false otherwise.
 *
 * @return {Object} Property: current effectivity view model property
 */
var getCurrentEffectivityAsVMProperty = function( productContextInfo, effectivityFeature, isAllFeatureActive ) {
    var vmProperty;

    switch ( effectivityFeature ) {
        case 'Awb0UnitRangeEffectivityFeature':
            // Get the display string for Unit only.
            var currentlyAppliedUnitEffStr = apsCoreSvc.getDecoratedUnitEffectivityDisplayStr(
                productContextInfo.props.awb0StartEffUnits.dbValues[0], productContextInfo.props.awb0EndEffUnits.dbValues[0] );
            if ( !isAllFeatureActive ) {
                // Try to check if Dates are also present along with units.
                if ( productContextInfo.props.awb0StartEffDates.dbValues[0] || productContextInfo.props.awb0EndEffDates.dbValues[0] ) {
                    var dateDisplayStr = apsCoreSvc.getDecoratedDateEffectivityDisplayStr(
                        productContextInfo.props.awb0StartEffDates.dbValues[0], productContextInfo.props.awb0EndEffDates.dbValues[0] );
                    currentlyAppliedUnitEffStr = currentlyAppliedUnitEffStr + ', ' + dateDisplayStr;
                }
            }

            // Now create the VM property with this display name.
            vmProperty = uwPropertyService.createViewModelProperty(
                currentlyAppliedUnitEffStr, currentlyAppliedUnitEffStr, 'STRING', currentlyAppliedUnitEffStr, '' );
            vmProperty.uiValue = currentlyAppliedUnitEffStr;

            break;

        case 'Awb0DateRangeEffectivityFeature':
            // Get the display string for Date.
            var currentlyAppliedDateEffStr = apsCoreSvc.getDecoratedDateEffectivityDisplayStr(
                productContextInfo.props.awb0StartEffDates.dbValues[0], productContextInfo.props.awb0EndEffDates.dbValues[0] );
            if ( !isAllFeatureActive ) {
                // Try to check if Dates are also present along with units.
                if ( productContextInfo.props.awb0StartEffUnits.dbValues[0] > 0 || productContextInfo.props.awb0EndEffUnits.dbValues[0] > 0 ) {
                    var unitDisplayStr = apsCoreSvc.getDecoratedUnitEffectivityDisplayStr(
                        productContextInfo.props.awb0StartEffUnits.dbValues[0], productContextInfo.props.awb0EndEffUnits.dbValues[0] );
                    currentlyAppliedDateEffStr = currentlyAppliedDateEffStr + ', ' + unitDisplayStr;
                }
            }

            // Now create the VM property with this display name.
            vmProperty = uwPropertyService.createViewModelProperty(
                currentlyAppliedDateEffStr, currentlyAppliedDateEffStr, 'STRING', currentlyAppliedDateEffStr, '' );
            vmProperty.uiValue = currentlyAppliedDateEffStr;

            break;

        default:
            vmProperty = uwPropertyService.createViewModelProperty(
                productContextInfo.props.fgf0EffectivityDisplay.dbValues[0],
                productContextInfo.props.fgf0EffectivityDisplay.uiValues[0], 'STRING',
                productContextInfo.props.fgf0EffectivityDisplay.dbValues[0], '' );
            vmProperty.uiValue = productContextInfo.props.fgf0EffectivityDisplay.uiValues[0];
    }

    return vmProperty;
};

/**
 * Create and get a view model property based on the current effectivity property stored on product context
 * info.
 *
 * @param {String} featureName: Name of the feature returned by the server.
 *
 * @return {Object} Property: current effectivity view model property
 */
export let getEffectivityDisplayInfo = function( featureName, occContext ) {
    //Set the state of features
    var productContextInfo = occContext.productContextInfo;
    var readOnlyFeatures = omStateHandler.getReadOnlyFeaturesFromPCI( productContextInfo );

    //Create the effectivity data structure to return to the caller
    var effectivityData = {};

    if ( readOnlyFeatures[featureName] === true ) {
        effectivityData.featureReadOnly = true;
    } else {
        effectivityData.featureReadOnly = false;
    }

    if ( readOnlyFeatures.Fgf0EffectivityIntentFeature === true ) {
        effectivityData.intentFeatureReadOnly = true;
    } else {
        effectivityData.intentFeatureReadOnly = false;
    }

    //Set the effectivity display prop and start and end units

    if ( productContextInfo ) {
        var currentUnitRangeEffectivity;
        if ( effectivityData.featureReadOnly || effectivityData.intentFeatureReadOnly ) {
            // If feature is read only, then we do not need formatted str. We will use the display string.
            featureName = 'readOnly';
        }
        if ( occContext.effIntentCtx ) {
            occContext.effIntentCtx.isReadOnly = effectivityData.featureReadOnly;
        }

        if ( productContextInfo.props.awb0StartEffUnits.dbValues.length > 0 && productContextInfo.props.awb0EndEffUnits.dbValues.length > 0 ) {
            var currentlyAppliedUnitEffStr = apsCoreSvc.getUnitEffectivityDisplayStr(
                productContextInfo.props.awb0StartEffUnits.dbValues[0], productContextInfo.props.awb0EndEffUnits.dbValues[0] );

            effectivityData.unitRangeText = currentlyAppliedUnitEffStr;
        } else {
            effectivityData.unitRangeText = '';
        }


        currentUnitRangeEffectivity = getCurrentEffectivityAsVMProperty( productContextInfo, featureName,
            occContext.supportedFeatures.Fgf0AllEffectivityConfigFeature );
        if ( currentUnitRangeEffectivity ) {
            effectivityData.currentEffectivity = currentUnitRangeEffectivity;
            effectivityData.effectivityInfo = {};
            if ( productContextInfo.props.awb0StartEffUnits ) {
                effectivityData.effectivityInfo.currentStartEffUnits = productContextInfo.props.awb0StartEffUnits;
            }
            if ( productContextInfo.props.awb0EndEffUnits ) {
                effectivityData.effectivityInfo.currentEndEffUnits = productContextInfo.props.awb0EndEffUnits;
            }
            if ( productContextInfo.props.awb0StartEffDates ) {
                effectivityData.effectivityInfo.currentStartEffDates = productContextInfo.props.awb0StartEffDates;
            }
            if ( productContextInfo.props.awb0EndEffDates ) {
                effectivityData.effectivityInfo.currentEndEffDates = productContextInfo.props.awb0EndEffDates;
            }
            //set the intent formula
            if ( productContextInfo.props.fgf0IntentFormulaList.dbValues[0] ) {
                effectivityData.effectivityInfo.currentIntentFormula = productContextInfo.props.fgf0IntentFormulaList.dbValues[0];
                apsEffIntentSvc.setIntentFormulaToEdit( productContextInfo.props.fgf0IntentFormulaList.dbValues[0] );
            } else {
                apsEffIntentSvc.clearExistingFormula();
            }
        }
    }
    return effectivityData;
};

/**
 * Populate Start and End Dates from the current effectivity property stored on product context
 * info.
 *
 * @param {String} featureName: Name of the feature returned by the server.
 *
 * @param {Object} data - The ViewModel object of the Effectivity Date view
 *
 */
export let getEffectivityInfoAndPopulateDates = function( occContext ) {
    //Set the state of features
    var productContextInfo = occContext.productContextInfo;

    //Create the effectivity data structure to return to the caller
    var effectivityData = {};

    //Set the effectivity display prop and start and end units
    if ( productContextInfo ) {
        var currentUnitRangeEffectivity;


        effectivityData.effectivityInfo = {};
        if ( productContextInfo.props.awb0StartEffUnits ) {
            effectivityData.effectivityInfo.currentStartEffUnits = productContextInfo.props.awb0StartEffUnits;
        }
        if ( productContextInfo.props.awb0EndEffUnits ) {
            effectivityData.effectivityInfo.currentEndEffUnits = productContextInfo.props.awb0EndEffUnits;
        }
        if ( productContextInfo.props.awb0StartEffDates ) {
            effectivityData.effectivityInfo.currentStartEffDates = productContextInfo.props.awb0StartEffDates;
        }
        if ( productContextInfo.props.awb0EndEffDates ) {
            effectivityData.effectivityInfo.currentEndEffDates = productContextInfo.props.awb0EndEffDates;
        }
        //set the intent formula
        if ( productContextInfo.props.fgf0IntentFormulaList.dbValues[0] ) {
            effectivityData.effectivityInfo.currentIntentFormula = productContextInfo.props.fgf0IntentFormulaList.dbValues[0];
            apsEffIntentSvc.setIntentFormulaToEdit( productContextInfo.props.fgf0IntentFormulaList.dbValues[0] );
        } else {
            apsEffIntentSvc.clearExistingFormula();
        }
    }

    // Populate Start and End Dates from Effectivity Info
    var existingEffectivityInfo = effectivityData.effectivityInfo;

    if ( existingEffectivityInfo.currentStartEffDates.dbValues.length === 1 &&
        existingEffectivityInfo.currentEndEffDates.dbValues.length === 1 ) {
        return ApsEffectivityValidationService.instance.populateDateRangeEffectivityDates( effectivityData.effectivityInfo );
    }
};


export let getEffectivity = function( unitRangeText ) {
    let startUnitValue; let endUnitValue;
    //Parse and get the new effectivity units
    var effectivityRange = {};

    effectivityRange = ApsEffectivityValidationService.instance.getUnitRangesFromEffectivityString(
        unitRangeText.dbValue );

    startUnitValue = Number( effectivityRange.startUnit );
    endUnitValue = Number( effectivityRange.endUnit );
    return { startUnitValue, endUnitValue };
};

/**
 * Create and get a view model property based on the current effectivity property stored on product context
 * info. This is used to display the effectivity in the header
 *
 * @param {String} displayName: Name of the effectivity feature active.
 * @return {Object} current effectivity view model property
 */
export let getHeaderEffectivityDisplayInfo = function( displayName, occContext ) {
    //Create the effectivity data structure to return to the caller
    var effectivityData = exports.getEffectivityDisplayInfo( displayName, occContext );

    if ( ( effectivityData.intentFeatureReadOnly || effectivityData.featureReadOnly ) && effectivityData.currentEffectivity ) {
        effectivityData.currentEffectivity.uiValue = exports.getMultipleDisplayName();
    }
    return { currentEffectivity: effectivityData.currentEffectivity };
};

/**
 * Create and get a view model property based on the current organization scheme property stored on product
 * context info.
 *
 * @param {Object} productContextInfo: PCI
 * @return {Object} Property current organization scheme view model property
 */
var getOrganizationSchemeAsVMProperty = function( productContextInfo ) {
    var vmProperty = null;
    if ( productContextInfo.props.fgf0PartitionScheme ) {
        vmProperty = uwPropertyService.createViewModelProperty(
            productContextInfo.props.fgf0PartitionScheme.dbValues[0],
            productContextInfo.props.fgf0PartitionScheme.uiValues[0], 'STRING',
            productContextInfo.props.fgf0PartitionScheme.dbValues[0], '' );
        vmProperty.uiValue = productContextInfo.props.fgf0PartitionScheme.uiValues[0];
    }
    return vmProperty;
};

export let getNoneOptionDisplayName = function() {
    var resource = 'Occmgmt4GFMessages';
    var localTextBundle = localeSvc.getLoadedText( resource );
    return localTextBundle.FgfNone;
};

export let getMultipleDisplayName = function() {
    var resource = 'Occmgmt4GFMessages';
    var localTextBundle = localeSvc.getLoadedText( resource );
    return localTextBundle.FgfMultiple;
};

/**
 * Create and get a view model property based on the current source context property stored on product
 * context info.
 *
 * @return (Property) current source context view model property
 */
var getSourceContextAsVMProperty = function( productContextInfo ) {
    var vmProperty = null;
    if ( productContextInfo.props.fgf0CurrentSourceContext ) {
        var currentSourceContext = cdm.getObject( productContextInfo.props.fgf0CurrentSourceContext.dbValues[0] );
        if ( currentSourceContext ) {
            vmProperty = uwPropertyService.createViewModelProperty(
                productContextInfo.props.fgf0CurrentSourceContext.dbValues[0],
                productContextInfo.props.fgf0CurrentSourceContext.uiValues[0], 'STRING',
                productContextInfo.props.fgf0CurrentSourceContext.dbValues[0], '' );
            vmProperty.uiValue = productContextInfo.props.fgf0CurrentSourceContext.uiValues[0];
        } else {
            // Show None
            var noneDisplayName = exports.getNoneOptionDisplayName();
            vmProperty = uwPropertyService.createViewModelProperty( '', noneDisplayName, 'STRING', '', '' );
            vmProperty.uiValue = noneDisplayName;
        }
    }
    return vmProperty;
};

/**
 * Return the SourceContextInfoMap on the aceActiveContext
 */
var getSourceContextInfoMap = function( occContext ) {
    var sourceContextInfo = null;
    var productContextInfo = occContext.productContextInfo;
    if ( productContextInfo && productContextInfo.props.fgf0CurrentSourceContext ) {
        var currentSourceContext = cdm.getObject( productContextInfo.props.fgf0CurrentSourceContext.dbValues[0] );
        if ( currentSourceContext ) {
            var sourceContext = productContextInfo.props.fgf0CurrentSourceContext.dbValues[0];
            if ( occContext.sourceContextToInfoMap ) {
                sourceContextInfo = occContext.sourceContextToInfoMap[sourceContext];
            }
        }
    }
    return sourceContextInfo;
};

/**
 * Create and get a view model property based on the current source context revision rule property stored on
 * occmgtContext.
 *
 * @return (Property) current source context revision rule view model property
 */
var getCurrentSourceContextRevisionRuleAsVMProperty = function( sourceContextInfo ) {
    var vmProperty = null;
    if ( sourceContextInfo && sourceContextInfo.revRuleName ) {
        var sourceContextRevRuleValue = sourceContextInfo.revRuleName;
        var resource = 'Occmgmt4GFMessages';
        var localTextBundle = localeSvc.getLoadedText( resource );
        var revRuleDisplayName = localTextBundle.CurrentSourceContextRevisionRuleName;
        vmProperty = uwPropertyService.createViewModelProperty( '', revRuleDisplayName, 'STRING', '',
            sourceContextRevRuleValue );
        vmProperty.uiValue = sourceContextRevRuleValue;
    }

    return vmProperty;
};

/**
 * Create and get a view model property based on the current source context effectivityproperty stored on
 * aceActiveContext.
 *
 * @return (Property) current source context effectivity view model property
 */
var getCurrentSourceContextEffectivityAsVMProperty = function( sourceContextInfo ) {
    var vmProperty = null;
    if ( sourceContextInfo && sourceContextInfo.effectivityFormula ) {
        var sourceContextEffectivityValue = sourceContextInfo.effectivityFormula;
        var resource = 'Occmgmt4GFMessages';
        var localTextBundle = localeSvc.getLoadedText( resource );
        var effectivityDisplayName = localTextBundle.CurrentSourceContextEffectivityName;
        vmProperty = uwPropertyService.createViewModelProperty( '', effectivityDisplayName, 'STRING', '',
            sourceContextEffectivityValue );
        vmProperty.uiValue = sourceContextEffectivityValue;
    }

    return vmProperty;
};

/**
 * Create and get a view model property based on the current source context variant rule property stored on
 * aceActiveContext.
 *
 * @return (Property) current source context variant rule view model property
 */
var getCurrentSourceContextVariantRuleAsVMProperty = function( sourceContextInfo ) {
    var vmProperty = null;
    if ( sourceContextInfo ) {
        var resource = 'Occmgmt4GFMessages';
        var localTextBundle = localeSvc.getLoadedText( resource );
        var variantDisplayName = localTextBundle.CurrentSourceContextVariantRuleName;

        var sourceContextVariantValue;
        if ( !sourceContextInfo.varRuleName ) {
            resource = 'OccurrenceManagementConstants';
            localTextBundle = localeSvc.getLoadedText( resource );
            sourceContextVariantValue = [ localTextBundle.useNoVariantRuleLabel ];
        } else {
            sourceContextVariantValue = sourceContextInfo.varRuleName;
        }
        vmProperty = uwPropertyService.createViewModelProperty( '', variantDisplayName, 'STRINGARRAY', '',
            sourceContextVariantValue );
        vmProperty.uiValue = sourceContextVariantValue;
        uwPropertyService.setIsArray( vmProperty, Array.isArray( sourceContextVariantValue ) );
    }

    return vmProperty;
};

/**
 * Create and get a view model property based on the current view stored in a preference
 *
 * @return (Property) current view view model property
 */


var getViewAsVMProperty = function( internalValueOfView, displayValueOfView ) {
    let vmProperty = uwPropertyService.createViewModelProperty( 'fgfView', displayValueOfView, 'STRING',
        internalValueOfView, '' );
    vmProperty.uiValue = displayValueOfView;
    return vmProperty;
};

/**
 * Get the display value of view
 *
 * @return Display value
 */

var getDisplayValueOfView = function( dbValueOfView ) {
    var displayValue;

    var resource = 'SupportedViews';
    var localTextBundle = localeSvc.getLoadedText( resource );
    if ( localTextBundle ) {
        displayValue = localTextBundle[dbValueOfView];
    } else {
        localeSvc.getTextPromise( resource ).then( function() {
            displayValue = localTextBundle[dbValueOfView];
        } );
    }

    return displayValue;
};

/**
 * Adds 'None' option to source context list.
 *
 * @return (Object) - The search results for source contexts.
 */
export let addNoneOptionToResults = function( response ) {
    if ( !response.searchResults ) {
        response.searchResults = [];
    }

    if ( response.totalLoaded <= 20 ) {
        var noneDisplayName = exports.getNoneOptionDisplayName();

        var noneOption = tcVmoSvc.createViewModelObjectById( 'noneObject' );
        noneOption.props = {
            object_name: {
                dbValue: noneDisplayName
            }
        };

        // Add 'None' option to search results
        response.searchResults.splice( 0, 0, noneOption );
        response.totalFound++;
    }

    return response.searchResults;
};

export let evaluateStartIndexForSourceContextDataProvider = function( data ) {
    if ( data.dataProviders.getSourceContexts.startIndex === 0 ) {
        return 0;
    }

    if ( data.dataProviders.getSourceContexts.viewModelCollection.loadedVMObjects &&
        data.dataProviders.getSourceContexts.viewModelCollection.loadedVMObjects.length > 0 ) {
        return data.dataProviders.getSourceContexts.viewModelCollection.loadedVMObjects.length - 1;
    }
};


/**
 * Clear dataprovider content.
 */
var clearDataProviderContent = function( dataProvider ) {
    if ( dataProvider ) {
        dataProvider.viewModelCollection.clear();
        dataProvider.selectionModel.selectedObjects = [];
    }
};

/**
 * get partition scheme from PCI object
 */
var getPartitionSchemeFromProductContextInfo = function( productContextInfo ) {
    if ( productContextInfo ) {
        var currentPartitionScheme = productContextInfo.props.fgf0PartitionScheme;
        if ( currentPartitionScheme && currentPartitionScheme.dbValues &&
            currentPartitionScheme.dbValues.length > 0 ) {
            return getOrganizationSchemeAsVMProperty( productContextInfo );
        }
    }
    return null;
};

/**
 * method to get partition Scheme
 */
var populatePartitionSchemes = function( productContextInfo ) {
    var currentPartitionScheme = getPartitionSchemeFromProductContextInfo( productContextInfo );
    if ( currentPartitionScheme === null || !currentPartitionScheme.uiValue ) {
        var noneDisplayName = exports.getNoneOptionDisplayName();
        currentPartitionScheme = uwPropertyService.createViewModelProperty( '', noneDisplayName, 'STRING', '', '' );
        currentPartitionScheme.uiValue = noneDisplayName;
        currentPartitionScheme.ruleIndex = 0;
    }

    return currentPartitionScheme;
};

/**
 * Get current application model from PCI and set it on currentApplicationModel. When selected object belongs to
 * a different application model, clear dataProvider content.
 */
var populateCurrentApplicationModel = function( data, productContextInfo ) {
    if ( productContextInfo && productContextInfo.props && productContextInfo.props.awb0Product &&
        productContextInfo.props.awb0Product.dbValues ) {
        var newApplicationModel = productContextInfo.props.awb0Product.dbValues[0];
        if ( data.currentApplicationModel !== newApplicationModel && data.dataProviders &&
            data.dataProviders.getOrganizationSchemes &&
            data.dataProviders.getOrganizationSchemes.viewModelCollection &&
            data.dataProviders.getOrganizationSchemes.viewModelCollection.loadedVMObjects.length > 0 ) {
            clearDataProviderContent( data.dataProviders.getOrganizationSchemes );
        }
        return newApplicationModel;
    }
};

/**
 * Function to get the Occurrence Scheme information as ViewModelProperty from the product context info
 *
 * @return (Void)
 */
export let getOrganizationSchemeInfo = function( data, occContext ) {
    if ( data ) {
        var valuesFromPCI = {};

        valuesFromPCI.currentOrganizationScheme = null;
        valuesFromPCI.currentApplicationModel = null;
        let productContextInfo = occContext.productContextInfo;
        if ( productContextInfo ) {
            valuesFromPCI.currentApplicationModel = populateCurrentApplicationModel( data, productContextInfo );

            valuesFromPCI.currentOrganizationScheme = populatePartitionSchemes( productContextInfo );
        }
    }
    return valuesFromPCI;
};

/**
 * Function to reset the InActive View so that the Organization panel gets visible on the header of the Inactive View
 * It is reestricted to be executed only when organization is created for the first time in Split View Mode
 *
 * @return (Void)
 */
export let updateInActiveViewOrganizationScheme = function( occContext ) {
    var inActiveView = appCtxSvc.ctx[occmgmtSplitViewUpdateService.getInactiveViewKey()];
    //In case of Design view is not available in CBA partition case then inActiveView is coming as undefined.
    if ( inActiveView && inActiveView.productContextInfo && inActiveView.productContextInfo.props.fgf0PartitionScheme.dbValues[0] === null && inActiveView.currentState.uid === occContext.currentState.uid &&  typeof inActiveView.supportedFeatures.Fgf0OrganizationSchemeFeature  === 'undefined'  ) {
        eventBus.publish( 'acePwa.reset', {
            viewToReset: occmgmtSplitViewUpdateService.getInactiveViewKey(),
            retainTreeExpansionStates: true,
            silentReload: true
        } );
    }
};

/**
 * process performSearch SOA response containing list of partition scheme VMOs. Add 'None' option in the
 * beginning of the schemes list when Fgf0NoOrganizationSchemeFeature is supported
 */
export let processOrganizationSchemesResp = function( response, supportedFeatures ) {
    if ( response.partialErrors || response.ServiceData && response.ServiceData.partialErrors ) {
        return response;
    }
    var organizationSchemes = [];

    if ( response.searchResults ) {
        organizationSchemes = response.searchResults;
    }

    //TODO : Fix me for MSM support - isFeatureSupported works on aceActiveContext but MSM there are different context avaliable

    // Add 'None' only when Fgf0NoOrganizationSchemeFeature is supported
    if ( supportedFeatures && supportedFeatures.Fgf0NoOrganizationSchemeFeature ) {
        var noneDisplayName = exports.getNoneOptionDisplayName();
        var noneScheme = tcVmoSvc.createViewModelObjectById( 'noneObject' );
        noneScheme.props = {
            object_string: {
                dbValue: noneDisplayName
            }
        };

        //Add 'No Scheme" option and increase totalFound count
        organizationSchemes.splice( 0, 0, noneScheme );
        response.totalFound += 1;
    }
    return organizationSchemes;
};
/**
 * Function to get the Source Context information as ViewModelProperty from the product context info
 *
 * @return (sourceContextInfo)
 */

export let getSourceContextInfo = function( occContext ) {
    var productContextInfo = occContext.productContextInfo;
    var sourceContextInfo = {
        isSourceContextFeatureReadOnly: false,
        sourceContextAsVMProperty: null
    };
    if ( productContextInfo ) {
        var readOnlyFeatures = omStateHandler.getReadOnlyFeaturesFromPCI( productContextInfo );
        if ( readOnlyFeatures.Fgf0SourceContextFeature === true ) {
            sourceContextInfo.isSourceContextFeatureReadOnly = true;
        }
        sourceContextInfo.sourceContextAsVMProperty = getSourceContextAsVMProperty( productContextInfo );
    }
    return sourceContextInfo;
};
/**
 * Function to get the Source Context configuration information as ViewModelProperty from the product context info
 *
 * @return (currentSourceContextConfigurationData)
 */
export let getSourceContextConfigurationInfo = function( occContext ) {
    //Create the source context data structure to return to the caller
    var currentSourceContextConfigurationData = {};

    var sourceContextinfo = getSourceContextInfoMap( occContext );
    currentSourceContextConfigurationData.currentSourceContextRevisionRule = getCurrentSourceContextRevisionRuleAsVMProperty( sourceContextinfo );
    currentSourceContextConfigurationData.currentSourceContextEffectivity = getCurrentSourceContextEffectivityAsVMProperty( sourceContextinfo );
    currentSourceContextConfigurationData.currentSourceContextVariantRule = getCurrentSourceContextVariantRuleAsVMProperty( sourceContextinfo );

    return currentSourceContextConfigurationData;
};

/**
 * Function to get the Source Context configuration information as ViewModelProperty from the product context info
 *
 * @return (currentSourceContextConfigurationData)
 */
export let getSourceContextConfigurationString = function( occContext ) {
    //Create the source context data structure to return to the caller
    var currentSourceContextConfigurationStr = '';

    var sourceContextInfo = getSourceContextInfoMap( occContext );
    if ( sourceContextInfo ) {
        var resource = 'Occmgmt4GFMessages';
        var localTextBundle = localeSvc.getLoadedText( resource );

        if ( sourceContextInfo.revRuleName ) {
            currentSourceContextConfigurationStr += localTextBundle.CurrentSourceContextRevisionRuleName;
            currentSourceContextConfigurationStr = currentSourceContextConfigurationStr + ': ' + sourceContextInfo.revRuleName;
        }
        if ( sourceContextInfo.effectivityFormula ) {
            currentSourceContextConfigurationStr = currentSourceContextConfigurationStr + '\n' + localTextBundle.CurrentSourceContextEffectivityName;
            currentSourceContextConfigurationStr = currentSourceContextConfigurationStr + ': ' + sourceContextInfo.effectivityFormula;
        }
        if ( sourceContextInfo.varRuleName ) {
            currentSourceContextConfigurationStr = currentSourceContextConfigurationStr + '\n' + localTextBundle.CurrentSourceContextVariantRuleName;

            if ( sourceContextInfo.varRuleName.length === 0 ) {
                resource = 'OccurrenceManagementConstants';
                localTextBundle = localeSvc.getLoadedText( resource );
                currentSourceContextConfigurationStr = currentSourceContextConfigurationStr + ': ' + [ localTextBundle.useNoVariantRuleLabel ];
            } else {
                currentSourceContextConfigurationStr = currentSourceContextConfigurationStr + ': ' + sourceContextInfo.varRuleName.split( '#$' );
            }
        }
    }
    return currentSourceContextConfigurationStr;
};
/**
 * Populates the View information to the view model from the product context info.
 *
 * @param {Object} data - The view model into which the information must be populated.
 *
 * @return (Void)
 */
export let getViewInfo = function( occContext ) {
    var internalValueOfView;
    var resource = 'SupportedViews';
    var productContextInfo = occContext.productContextInfo;
    let view;


    if ( productContextInfo ) {
        internalValueOfView = productContextInfo.props.fgf0ViewList.dbValues[0];
        var displayValueOfView = getDisplayValueOfView( internalValueOfView );
        view = getViewAsVMProperty( internalValueOfView, displayValueOfView );
    }

    return { view };
};


/**
 * Process the response from the server
 */

export let getAllViews = function( response ) {
    var allViews = [];

    for ( var i = 0; i < response.response[0].values.values.length; i++ ) {
        var propInternalValue = response.response[0].values.values[i];
        var propDisplayValue = getDisplayValueOfView( propInternalValue );
        var view = uwPropertyService.createViewModelProperty( 'fgfView', propDisplayValue, 'STRING',
            propInternalValue, '' );
        view.propDisplayValue = propDisplayValue;
        allViews.push( view );
    }
    return allViews;
};

/**
 * Function to get the nearest 4GF parent object for the given model object
 */

export let getNearestFGParent = function( modelObject ) {
    //This function is called when opened element is not Application Model as well not a Partition.
    //So simply started reading the Parent property
    //Traverse the parent hierarchy and find the nearest parent partition
    var parent = modelObject;

    while ( parent !== null ) {
        var parentProperty = parent.props.awb0Parent;
        if ( parentProperty !== null ) {
            parent = cdm.getObject( parentProperty.dbValues[0] );

            //There is no synchronous function to get the underline object, so doing the type check based on runtime object type
            if ( parent.modelType.typeHierarchyArray.indexOf( 'Fgf0PartitionElement' ) > -1 ) {
                break;
            }
        }
    }
    return parent;
};

/**
 * Function to call the ShowObject JS handler for the given UID. ShowObject JS handler will call the respective
 * delegate
 */
export let showObjectJS = function( uidToShow ) {
    //Get the ViewModelObject for the given UID
    var configuredObjVMO = tcVmoSvc.createViewModelObjectById( uidToShow );
    showObjectCmdHandler.execute( configuredObjVMO, null, false );
};


/**
 * Update Effectivity date range on Configuration Panel
 * @param {Object} data The ViewModel object of the Effectivity Date Range subView
 */
export let applyDateRangeEffectivityFromSubPanel = function( startDate, endDate, endDateOptions ) {
    var effectivityRange = ApsEffectivityValidationService.instance.getDateRangesFromEffectivityDates( startDate, endDate, endDateOptions.dbValue );

    var startJSDate;
    var endJSDate;

    if ( effectivityRange.startDate === ApsEffectivityValidationService.instance.NULLDATE_WITH_TIME ) {
        startJSDate = '';
    } else {
        startJSDate = effectivityRange.startDate;
    }

    // UP
    // "UP" value for date effectivity with time format in GMT. */
    // _UP_DATE_WITH_TIME_IN_GMT = "9999-12-30T00:00:00+00:00";
    if ( endDateOptions.dbValue === ApsEffectivityValidationService.instance.UP ) {
        endJSDate = '9999-12-30T00:00:00+00:00';
    }

    // SO
    // "SO" (Stock Out) value for date effectivity with time format in GMT. */
    // _SO_DATE_WITH_TIME_IN_GMT = "9999-12-26T00:00:00+00:00";
    else if ( endDateOptions.dbValue === ApsEffectivityValidationService.instance.SO ) {
        endJSDate = '9999-12-26T00:00:00+00:00';
    } else {
        if ( effectivityRange.endDate === ApsEffectivityValidationService.instance.NULLDATE_WITH_TIME ) {
            endJSDate = '';
        } else {
            endJSDate = effectivityRange.endDate;
        }
    }
    return { startJSDate, endJSDate };
};

let _4gProps = [
    {
        name: 'fgb0ConfiguredPart'
    }
];

const fgfPropertyHandler = {
    key: 'fgf0Foundation',
    callbackFunction: ( overriddenPropertyPolicy ) => {
        occmgmtTTDataService.updateOverriddenPropertyPolicy( overriddenPropertyPolicy, 'Awb0PositionedElement', _4gProps );
    },
    condition: ( occContext ) => {
        if( !_.isUndefined( occContext.supportedFeatures ) && !_.isUndefined( occContext.supportedFeatures['4GStructureFeature'] ) &&
        occContext.supportedFeatures['4GStructureFeature'] ) { return true; }
        return false;
    }
};

/**
 * Register the call back function for each and every property which needs to add as a part of overridden property policy.
 */
export let registerHandlerForOverriddenProperties = function( ) {
    occmgmtTTDataService.registerOverriddenPropertyPolicyHandler( fgfPropertyHandler );
};

export let setOrganizationScheme = function( eventData ) {
    eventBus.publish( 'awConfigPanel.partitionSchemeChanged', eventData );
};

export let updatePartitionSchemeName = function( eventData, occContext ) {
    let schemeObj = {};
    if( eventData ) {
        schemeObj.currentOrganizationScheme = null;
        if ( eventData.uid !== 'noneObject' ) {
            if ( occContext && eventData.uid !== occContext.productContextInfo.props.fgf0PartitionScheme.dbValues[0] ) {
                schemeObj.currentOrganizationScheme = uwPropertyService.createViewModelProperty(
                    eventData.uid,
                    eventData.cellHeader1, 'STRING', eventData.uid, '' );
                schemeObj.currentOrganizationScheme.uiValue = eventData.cellHeader1;
                exports.setOrganizationScheme( eventData );
            } else{
                schemeObj.currentOrganizationScheme = uwPropertyService.createViewModelProperty(
                    eventData.uid,
                    eventData.cellHeader1, 'STRING', eventData.uid, '' );
                schemeObj.currentOrganizationScheme.uiValue = eventData.cellHeader1;
            }
        } else {
            var noneDisplayName = exports.getNoneOptionDisplayName();
            schemeObj.currentOrganizationScheme = uwPropertyService.createViewModelProperty( '', noneDisplayName, 'STRING', '', '' );
            schemeObj.currentOrganizationScheme.uiValue = noneDisplayName;
            schemeObj.currentOrganizationScheme.ruleIndex = 0;

            if( occContext && ( !occContext.productContextInfo.props.fgf0PartitionScheme || occContext.productContextInfo.props.fgf0PartitionScheme.dbValues[0] !== null ) ) {
                exports.setOrganizationScheme( eventData );
            }
        }
    }

    return schemeObj;
};

/**
 * Highliting the exisiting partition scheme in the dropdown
 * @param {*} occContext The occurance context state including the details of the exisiting the partition scheme
 * @param {*} dataprovider The ViewModel object of the Partition Scheme subView
 */
export let selectOrganizationScheme = function( occContext, dataprovider ) {
    if( dataprovider.viewModelCollection.loadedVMObjects.length > 0 ) {
        let indexOfCurrentScheme = -1;
        if( occContext.productContextInfo.props.fgf0PartitionScheme && occContext.productContextInfo.props.fgf0PartitionScheme.dbValues[0] === null ) {
            indexOfCurrentScheme = 0;
        } else {
            indexOfCurrentScheme = dataprovider.viewModelCollection.loadedVMObjects
                .map( function( scheme ) {
                    return scheme.uid;
                } ).indexOf( occContext.productContextInfo.props.fgf0PartitionScheme.dbValues[ 0 ] );
        }

        //LCS-756783 - change the selection only if data provider selection is different, to avoid jumping behaviour
        if( indexOfCurrentScheme >= 0 && dataprovider.getSelectedIndexes()[0] !== indexOfCurrentScheme ) {
            dataprovider.changeObjectsSelection( indexOfCurrentScheme, indexOfCurrentScheme, true );
        }
    }
};

const cleanupAlternateIDHandler = {
    key: 'cleanupAlternateID',
    callbackFunction: ( vmNode ) => {
        delete vmNode.alternateID;
    },
    condition: ( treeLoadInput, pciUid ) => {
        let productContextInfo = cdmSvc.getObject( pciUid );
        if ( productContextInfo && occmgmtUtils.isFeatureSupported( productContextInfo, '4GStructureFeature' ) ) {
            return true;
        }
    }
};

export let registerTreeNodeCreationHandler = function() {
    aceViewModelTreeNodeCreateService.registerTreeNodeHandler( cleanupAlternateIDHandler );
};

export default exports = {
    checkValidConditionalElementSelectionsInPWA,
    getEffectivityDisplayInfo,
    getHeaderEffectivityDisplayInfo,
    getNoneOptionDisplayName,
    getMultipleDisplayName,
    addNoneOptionToResults,
    evaluateStartIndexForSourceContextDataProvider,
    getOrganizationSchemeInfo,
    updateInActiveViewOrganizationScheme,
    processOrganizationSchemesResp,
    getSourceContextInfo,
    getSourceContextConfigurationInfo,
    getSourceContextConfigurationString,
    getViewInfo,
    getAllViews,
    getNearestFGParent,
    showObjectJS,
    getEffectivity,
    applyDateRangeEffectivityFromSubPanel,
    getEffectivityInfoAndPopulateDates,
    registerHandlerForOverriddenProperties,
    setOrganizationScheme,
    updatePartitionSchemeName,
    selectOrganizationScheme,
    registerTreeNodeCreationHandler
};
