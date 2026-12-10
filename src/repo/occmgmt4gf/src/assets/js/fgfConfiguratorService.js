// Copyright (c) 2022 Siemens

/**
 * @module js/fgfConfiguratorService
 */
import appCtxSvc from 'js/appCtxService';
import aceConfiguratorTabsEvaluationService from 'js/aceConfiguratorTabsEvaluationService';
import _ from 'lodash';
import cdm from 'soa/kernel/clientDataModel';
import commandMapSvc from 'js/commandsMapService';
import occmgmtUtils from 'js/occmgmtUtils';

var exports = {};


/**
 * Evaluate the visibility of "Variant Conditions" tab
 * @param {Array} selectedObjs The selected objects collection
 * @param {Object} occContextValue Context passed to ACE sub-location
 * @returns {boolean} true if Variant Condition Authoring tab is visible and false otherwise
 */
let _evaluateVariantConditionsTabVisibility = function( selectedObjs, occContextValue ) {
    var enableVCA = false;
    if ( _.get( occContextValue, 'supportedFeatures.Awb0SupportsVariantConditionAuthoring' ) && !_.get( appCtxSvc, 'ctx.splitView.mode' ) ) {
        enableVCA = _enableVCAFor4GObjectsSelected( selectedObjs, occContextValue );
        // Check further if any of the below conditions are making VCA visibility to false.
        if ( enableVCA ) {
            // Verify that the selected objects are valid and belong to the same product.
            var validSelections = validateSelectionsToBeInSingleProduct( true, occContextValue );
            if ( validSelections.length === selectedObjs.length ) {
                // Now call the ace service to verify that the selections are valid for VCA.
                enableVCA = aceConfiguratorTabsEvaluationService.evaluateVariantConditionsTabVisibilityOnSelection( selectedObjs, occContextValue );
            }
        }
    }
    return enableVCA;
};

/**
 * Return the selected objects if they belong to the same product/subset
 * @param {boolean} excludeSubsetLine Pass in True if you want to exclude the subset line from validation, false otherwise.
 *                                  This is required while checking selection for VCV, where selecting the subset line is a valid selection.
 * @returns {Object} Valid target objects
  */
let validateSelectionsToBeInSingleProduct = function( excludeSubsetLine, occContext ) {
    var selections = appCtxSvc.getCtx( 'mselected' );
    var selectionObjs = [];


    if ( !( occContext.openedElement && occContext.openedElement.modelType ) ) {
        return selectionObjs;
    }
    if ( selections && selections.length > 0 ) {
        // fetch product of last selected element and it should be equal to product of rest selections
        var pciOfLastSelectedElement = cdm.getObject( occmgmtUtils.getProductContextForProvidedObject( selections[selections.length - 1], occContext ) );
        if ( pciOfLastSelectedElement && selections !== null && selections.length > 0 ) {
            for ( var i = 0; i < selections.length; i++ ) {
                if ( commandMapSvc.isInstanceOf( 'Fgf0PartitionElement', selections[i].modelType ) ) {
                    // Partitions are not supported in AW 5.2 for inclusion in recipe
                    continue;
                }
                var underlyingObj = null;
                //  Subset under Workset is not supported as valid object for recipe creation and VCA
                if ( excludeSubsetLine ) {
                    var parentUid = occmgmtUtils.getParentUid( selections[i] );
                    if ( parentUid ) {
                        var parentObj = cdm.getObject( parentUid );
                        if ( parentObj ) {
                            if ( parentObj.props.awb0UnderlyingObject ) {
                                var parentUnderlyingObj = cdm.getObject( parentObj.props.awb0UnderlyingObject.dbValues[0] );
                                if ( parentUnderlyingObj && parentUnderlyingObj.modelType.typeHierarchyArray.indexOf( 'Fnd0WorksetRevision' ) > -1 ) {
                                    continue;
                                }
                            } else {
                                continue;
                            }
                        }
                    }
                }

                if ( commandMapSvc.isInstanceOf( 'Awb0Element', selections[i].modelType ) &&
                    pciOfLastSelectedElement.uid === cdm.getObject( occmgmtUtils.getProductContextForProvidedObject( selections[i], occContext ) ).uid &&
                    occContext.openedElement.uid !== selections[i].uid ) {
                    underlyingObj = cdm.getObject( selections[i].props.awb0UnderlyingObject.dbValues[0] );
                }
                if ( underlyingObj !== null ) {
                    selectionObjs.push( selections[i] );
                }
            }
        }
    }
    return selectionObjs;
};


/**
 * Evaluate the visibility of "Variant Conditions" tab for 4G objects
 * @param {Array} selectedObjs The selected objects collection
 * @param {Object} occContextValue Context passed to ACE sub-location
 * @returns {boolean} true if Variant Condition Authoring tab is visible and false otherwise
 */

let _enableVCAFor4GObjectsSelected = function( selectedObjs, occContextValue ) {
    if ( isVariantConfigurableSelected( occContextValue, selectedObjs ) ) {
        return false;
    }
    var invalidObjsSelected = false;
    let currentProductUid = _.get( occContextValue, 'currentState.t_uid' );
    if ( currentProductUid ) {
        var product = cdm.getObject( currentProductUid );
        if ( product &&
            product.modelType &&
            ( product.modelType.typeHierarchyArray.indexOf( 'Cpd0DesignSubsetElement' ) > -1 || product.modelType.typeHierarchyArray
                .indexOf( 'Cpd0WorksetRevision' ) > -1 ) ) {
            invalidObjsSelected = areInvalid4GObjectsSelected( selectedObjs );
        }
    }
    return !invalidObjsSelected;
};


/**
 * Checks if variant configurable object is selected
 * @param {Object} occContextValue Context passed to ACE sub-location
 * @param {Array} selectedObjs The selected objects collection
 * @returns {boolean} true if variant configurable object is selected
 */
function isVariantConfigurableSelected( occContextValue, selectedObjs ) {
    var productUid = occContextValue.productContextInfo.props.awb0Product.dbValues[0];
    // if selections include the Top Bom line, return true else return false
    return selectedObjs.some( currentSelection => {
        let selectedUid;
        if ( currentSelection && currentSelection.props && currentSelection.props.awb0UnderlyingObject && currentSelection.props.awb0UnderlyingObject.dbValues ) {
            selectedUid = currentSelection.props.awb0UnderlyingObject.dbValues[0];
        }
        return productUid === selectedUid;
    } );
}


/**
 * Checks if any 4G objects that don't support authoring variant conditions selected or object that have
 * different product context selected
 * @param {Array} selectedObjs The selected objects collection
 * @returns {boolean} true if invalid 4G object is selected
 */
function areInvalid4GObjectsSelected( selectedObjs ) {
    var invalidObjsSelected = false;
    var parentUids = [];

    for ( var i = 0; i < selectedObjs.length; i++ ) {
        // check if selection is a subset
        if ( selectedObjs[i].modelType.typeHierarchyArray.indexOf( 'Fgd0DesignSubsetElement' ) > -1 ) {
            invalidObjsSelected = true;
            break;
        }
        if ( selectedObjs[i].props.awb0Parent ) {
            parentUids.push( selectedObjs[i].props.awb0Parent.dbValues[0] );
        }
    }
    // At least one of the selection is Subset so return
    if ( invalidObjsSelected ) {
        return true;
    }

    parentUids = _.uniq( parentUids );
    if ( parentUids.length > 1 ) {
        //When there are more than one parent objects for selections then
        // Check if parent of any selected element is a design subset element
        for ( var j = 0; j < parentUids.length; j++ ) {
            var parent = cdm.getObject( parentUids[j] );
            if ( parent && parent.modelType &&
                parent.modelType.typeHierarchyArray.indexOf( 'Fgd0DesignSubsetElement' ) > -1 ) {
                invalidObjsSelected = true;
                break;
            }
        }
    }
    return invalidObjsSelected;
}

/**
 * Evaluate the visibility of "Variant Configuration" tab
 * @param {Object} occContextValue Context passed to ACE sub-location
 * @returns {boolean} true if Variant Configuration tab is visible and false otherwise
 */
let _evaluateVariantConfigurationTabVisibility = function( occContextValue ) {
    var enableVCV = false;
    if ( _.get( occContextValue, 'supportedFeatures.Awb0SupportsFullScreenVariantConfiguration' ) && !_.get( appCtxSvc, 'ctx.splitView.mode' ) ) {
        // The code in AW61 is looking at worksetTopNode on the context. If worksetTopNode is not defined then it was returning TRUE.
        // In 4G worksetTopNode is always undefined. Hence returning ture below.
        enableVCV = true;
    }
    return enableVCV;
};

export let evaluateConfiguratorTabsVisibility = function( selections, occContext ) {
    if ( selections && occContext ) {
        let configuratorViewsDisplayContext = {
            showVariantConditionsView: _evaluateVariantConditionsTabVisibility( selections, occContext ),
            showVariantConfigurationView: _evaluateVariantConfigurationTabVisibility( occContext )
        };
        appCtxSvc.updatePartialCtx( 'configuratorViewsDisplayContext', configuratorViewsDisplayContext );
    }
};


export default exports = {
    evaluateConfiguratorTabsVisibility
};

