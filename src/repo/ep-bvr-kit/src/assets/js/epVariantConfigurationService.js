// @<COPYRIGHT>@
// ==================================================
// Copyright 2023.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

import appCtxSvc from 'js/appCtxService';
import dms from 'soa/dataManagementService';
import cdm from 'soa/kernel/clientDataModel';
import AwPromiseService from 'js/awPromiseService';
import epActivitiesService from 'js/epActivitiesService';
import epValidationModeUtil from 'js/epValidationModeUtil';
import { constants as epBvrConstants } from 'js/epBvrConstants';
import epTimeStudiesService from 'js/epTimeStudiesService';
import epStructureConfigurationSvc from 'js/epStructureConfigurationService';
import saveInputWriterService from 'js/saveInputWriterService';
import epSaveService from 'js/epSaveService';

/**
 * Service for Variant Configuration
 *
 * @module js/epVariantConfigurationService
 */

const EP_VARIANT_CONFIGURATION_MODE = 'epPageContext.showVariantConfigurationPanel';
const EP_SVR_OWNING_ITEM_ALLOWED_TYPES = 'preferences.EP_SVROwningItemAllowedTypes';
const FSC_SELECTED_OBJECTS = 'fscContext.selectedModelObjects';
const SUBLOCATION_CTX = 'sublocation.clientScopeURI';
const EBOM_MBOM_ALIGNMENT_PAGE = 'Mbm0MbomManagement';
const MBOM_SELECTED_KEY = 'mbomContext.treeDataProvider.selectedObjects';
const AWB_ELEMENT = 'Awb0Element';
const BOM_LINE = 'BOMLine';

/**
  * toggle Variant Rule Configuration Mode
  */
export function toggleVariantConfigurationPanel() {
    let isVariantConfigurationDisplayed = appCtxSvc.getCtx( EP_VARIANT_CONFIGURATION_MODE ) ? appCtxSvc.getCtx( EP_VARIANT_CONFIGURATION_MODE ) : false;

    // In case other panel is currently active - close it
    if( isVariantConfigurationDisplayed === false ) {
        epActivitiesService.toggleActivitiesTable( null );
        epValidationModeUtil.closeValidationPanel();
        epTimeStudiesService.closeTimeStudiesPanel();
    }

    appCtxSvc.updatePartialCtx( EP_VARIANT_CONFIGURATION_MODE, !isVariantConfigurationDisplayed );
}

/**
 * Close the Variant Configuration panel
 */
export function closeVariantConfigurationPanel() {
    appCtxSvc.unRegisterCtx( EP_VARIANT_CONFIGURATION_MODE );
}

/**
 * Check if it is allowed to save the custom variant rule on the selected object type
 * according to the types defined in EP_SVROwningItemAllowedTypes preference
 *
 * @returns {Boolean} true in case it is allowed to save the variant rule on the selected object type
 */
export function isValidSelection() {
    const allowedTypes = appCtxSvc.getCtx( EP_SVR_OWNING_ITEM_ALLOWED_TYPES );
    if( !allowedTypes ) {
        return false;
    }
    const sublocation = appCtxSvc.getCtx( SUBLOCATION_CTX );
    const selectedObjects = sublocation === EBOM_MBOM_ALIGNMENT_PAGE ? appCtxSvc.getCtx( MBOM_SELECTED_KEY ) : appCtxSvc.getCtx( FSC_SELECTED_OBJECTS );
    if( selectedObjects && selectedObjects.length === 1 ) {
        const selectedObj = selectedObjects[0];
        if( selectedObj.modelType.typeHierarchyArray.includes( BOM_LINE ) ) {
            return getBomLineType( selectedObj ).then( ( type ) => {
                return allowedTypes.includes( type );
            } );
        } else if( selectedObj.modelType.typeHierarchyArray.includes( AWB_ELEMENT ) ) {
            return getAwbElementType( selectedObj ).then( ( type ) => {
                return allowedTypes.includes( type );
            } );
        }
        return false;
    }
    return false;
}

/**
 * Get the BOMLine type
 *
 * @param {Object} obj BOMLine
 *
 * @returns {String} the element type
 */
function getBomLineType( obj ) {
    if( obj.props.bl_item_object_type ) {
        return AwPromiseService.instance.resolve( obj.props.bl_item_object_type.dbValues[0] );
    }
    return dms.getProperties( [ obj.uid ], [ epBvrConstants.BL_ITEM_OBJECT_TYPE_NAME ] ).then( ( res ) => {
        return res.modelObjects[obj.uid].props.bl_item_object_type.dbValues[0];
    } );
}

/**
 * Get the Awb0Element type
 *
 * @param {Object} obj Awb0Element
 *
 * @returns {String} the element type
 */
function getAwbElementType( obj ) {
    let awb0UnderlyingObject = cdm.getObject( obj.props.awb0UnderlyingObject.dbValues[0] );
    if( awb0UnderlyingObject ) {
        if( awb0UnderlyingObject.props.items_tag ) {
            const items_tag = cdm.getObject( awb0UnderlyingObject.props.items_tag.dbValues[0] );
            return AwPromiseService.instance.resolve( items_tag?.type );
        }
        return dms.getProperties( [ awb0UnderlyingObject.uid ], [ 'items_tag'  ] ).then( function() {
            const items_tag = cdm.getObject( awb0UnderlyingObject.props.items_tag.dbValues[0] );
            return items_tag?.type;
        } );
    }
    return AwPromiseService.instance.resolve( null );
}

/**
 * Apply Custom Configuration on the Plant BOP
 *
 * @param {StringArray} eventData the variant rule uid
 *
 * @returns {Object} saveResponse
 */
export function applyConfiguration( eventData ) {
    const subLocationName = appCtxSvc.getCtx( 'sublocation' ).nameToken;
    const isMbom = subLocationName === 'multiBOMManager:mbomContextSublocation';

    const epTaskPageContext = appCtxSvc.getCtx( 'epTaskPageContext' );
    const structure = isMbom ? epTaskPageContext.mbomStructure : epTaskPageContext.loadedObject;
    const structurePci = isMbom ? epTaskPageContext.mbomPCI : epTaskPageContext.processPCI;

    const saveWriter = saveInputWriterService.get();
    const targetAsm = {
        id: [ structure.uid ]
    };
    const configurationChange = {
        variantRule: eventData.variantRules
    };
    saveWriter.addConfigurationChangeEntry( targetAsm, configurationChange );
    const relatedObjects = [ structurePci, structure ];
    return epSaveService.saveChanges( saveWriter, false, relatedObjects, true ).then( function( appliedConfig ) {
        if( !isMbom ) { // Not Ebom-Mbom Alignment page
            // High Level Planning or Process Planning page (Process tree)
            epStructureConfigurationSvc.handleResponse( appliedConfig, true );
        }
        return Promise.resolve( appliedConfig );
    } );
}

export default {
    toggleVariantConfigurationPanel,
    closeVariantConfigurationPanel,
    isValidSelection,
    applyConfiguration
};

