// Copyright (c) 2022 Siemens

/**
 * @module js/mcadSelectionService
 *
 * @namespace mcadSelectionService
 */
import appCtxSvc from 'js/appCtxService';
import mcadCommandHelper from 'js/mcadCommandHelper';
import messagingService from 'js/messagingService';
import cdm from 'soa/kernel/clientDataModel';
import cmmSvc from 'soa/kernel/clientMetaModel';
import localeSvc from 'js/localeService';

var exports = {};

/**
 * @memberof mcadSelectionService
 *
 * @param {IModelObjectArray} selectedObjects - Collection of {IModelObject} to consider.
 * @param {StringArray} openSupportedTypes - Collection of supported {IModelObject} types to consider.
 *
 * @return {IModelObjectArray} Supported objects.
 */
export let getSupportedObjectsInNonAceMode = function( selectedObjects, openSupportedTypes ) {
    //Filter object based on the preference value.
    return mcadCommandHelper.filterSelectedObjectByOpenSupportedTypes( selectedObjects, openSupportedTypes );
};

/**
 * @memberof mcadSelectionService
 *
 * @param {IModelObjectArray} selectedObjects - Collection of {IModelObject} to consider.
 * @param {StringArray} openSupportedTypes - Collection of supported {IModelObject} types to consider.
 *
 * @return {IModelObjectArray} Supported objects.
 */
export let getSupportedObjectsInAceMode = function( selectedObjects, openSupportedTypes ) {
    var productContextInfo = exports.getProductcontextInfoInAceMode();
    var selectedObjs = [];
    if( null !== productContextInfo ) {
        selectedObjs.push( productContextInfo );
    } else {
        selectedObjs = mcadCommandHelper.filterSelectedObjectByOpenSupportedTypes( selectedObjects, openSupportedTypes );
    }
    return selectedObjs;
};

/**
 * @memberof mcadSelectionService
 *
 * @param {IModelObjectArray} selectedObjects - Collection of {IModelObject} to consider.
 *
 * @return {IModelObjectArray} Supported objects.
 */
export let getAwb0OccuranceObjectsInAceMode = function( selectedObjects ) {
    var productContextInfo = exports.getProductcontextInfoInAceMode();

    var selectedRunTimeAwb0Objects = [];

    if( null !== productContextInfo ) {
        selectedRunTimeAwb0Objects = mcadCommandHelper.filterSelectedObjectByOpenSupportedTypes( selectedObjects, [ 'Awb0Element' ] );

        if( null !== selectedRunTimeAwb0Objects && selectedRunTimeAwb0Objects.length === 1 ) {
            if( selectedRunTimeAwb0Objects[ 0 ].uid === appCtxSvc.ctx.occmgmtContext.openedElement.uid ) {
                selectedRunTimeAwb0Objects = null;
            }
        }
        if( selectedRunTimeAwb0Objects === null ) {
            selectedRunTimeAwb0Objects = [];
        }
    }
    return selectedRunTimeAwb0Objects;
};

/**
 * @memberof mcadSelectionService
 *
 * @return {Object} Product Context Info (PCI) In Ace Mode otherwise returns null.
 */
export let getProductcontextInfoInAceMode = function() {
    var productConetxtInfo = null;
    var object =  appCtxSvc.getCtx( 'occmgmtContext.productContextInfo' );
    if ( object ){
        productConetxtInfo = object;
    }
    return productConetxtInfo;
};

/**
 * @memberof mcadSelectionService
 *
 * @param {IModelObjectArray} selectedObjects - Collection of {IModelObject} to consider.
 * @param {StringArray} openSupportedTypes - Collection of supported {IModelObject} types to consider.
 *
 * @return {IModelObjectArray} Supported dataset objects.
 */
export let getsupportedDatasetSelectionList = function( selectedObjects, openSupportedTypes ) {
    var supportedDatasetSelectionList = null;
    //Filter object based on Dataset type.
    var datasetObjectList = mcadCommandHelper.filterSelectedObjectByOpenSupportedTypes( selectedObjects, [ 'Dataset' ] );
    if( datasetObjectList !== null ) {
        var supportedDatasetObjectList = mcadCommandHelper.filterSelectedObjectByOpenSupportedTypes( selectedObjects, openSupportedTypes );
        if( supportedDatasetObjectList !== null ) {
            supportedDatasetSelectionList = supportedDatasetObjectList;
        }
    }
    return supportedDatasetSelectionList;
};

/**
 * @memberof mcadSelectionService
 *
 * @param {IModelObject} object - Selected parent object to consider.
 *
 * @return {IModelObject} Underlying the object.
 */
export let getUnderlyingObject = function( object ) {
    var underlyingObj = null;
    if( object ) {
        var underlyingObjProp = object.props.awb0UnderlyingObject;
        if( underlyingObjProp ) {
            underlyingObj = cdm.getObject( underlyingObjProp.dbValues[ 0 ] );
        } else {
            underlyingObj = object;
        }
    }
    return underlyingObj;
};

/**
 * @memberof mcadSelectionService
 *
 * @param {IModelObject} object - Selected parent object to consider.
 *
 * @return {IModelObject} Context Object the object.
 */
export let getCtxObj = function( object ) {
    var ctxObj = null;
    if( object ) {
        if( cmmSvc.isInstanceOf( 'Dataset', object.modelType ) ) {
            //If dataset object is selected then we need add it's context object e.g. ItemRevision.
            ctxObj = exports.getUnderlyingObject( appCtxSvc.ctx.pselected );
        }else if ( cmmSvc.isInstanceOf( 'Fnd0TempAppSession', object.modelType )
                    || cmmSvc.isInstanceOf( 'Fnd0AppSession', object.modelType ) ) {
            ctxObj = exports.getProductcontextInfoInAceMode();
        }
    }
    return ctxObj;
};
/**
 * @memberof mcadSelectionService
 *
 * @param {StringArray} openSupportedTypes - Collection of supported {IModelObject} types to consider.
 * * @param {String} objectType - Object types to check.
 *
 * @return {boolean} wheather TempAppSession configured by CAD integration.
 */
export let isObjectTypeEnabledForOpen = function( openSupportedTypes, objectType ) {
    var isObjectTypeSupprted = false;
    if( openSupportedTypes ){
        var index = openSupportedTypes.indexOf( objectType );
        if (index > -1 ){
            isObjectTypeSupprted = true;
        }
    }
    return isObjectTypeSupprted;
};

/**
 * @memberof mcadSelectionService
 *
 *
 * @return {boolean} wheather TempAppSession configured by CAD integration.
 */
export let isSmartDiscoveryFiltersApplied = function() {
    var isSmartDiscoveryFilters = false;

    var productCtx = exports.getProductcontextInfoInAceMode();
    if( productCtx && productCtx.props.awb0FilterCount ){
        if (productCtx.props.awb0FilterCount.dbValues[0] > 0){
            isSmartDiscoveryFilters = true;
        }
    }
    return isSmartDiscoveryFilters;
};
/**
 * @memberof mcadSelectionService
 *
 *
 * @return {boolean} wheather isAppSessionType opened in Active workspace.
 */
export let isAppSessionType = function() {
    let isTypeSessionOpened = appCtxSvc.ctx.occmgmtContext &&
                            appCtxSvc.ctx.occmgmtContext.openedElement &&
                            appCtxSvc.ctx.occmgmtContext.openedElement.modelType.typeHierarchyArray.indexOf( 'Fnd0AppSession' ) >= 0;
    return isTypeSessionOpened;
};

/**
 * @memberof mcadSelectionService
 *
 *
 * @return {boolean} wheather isAppSessionType opened in Active workspace.
 */
export let getSessionDisplayName = function() {
    var appSessionName = null;
    let workingContextObj = appCtxSvc.ctx.aceActiveContext.context.workingContextObj;
    if (workingContextObj ) {
        appSessionName = appCtxSvc.ctx.aceActiveContext.context.workingContextObj.props.object_string.dbValues[0];
    }
    return appSessionName;
};

/**
 * @memberof mcadSelectionService
 *
 *
 * @return {boolean} getWorkingContext opened in Active workspace.
 */
export let getWorkingContext = function() {
    
    let workingContextObj = appCtxSvc.ctx.aceActiveContext.context.workingContextObj;
    
    return workingContextObj;
};

/**
 * @memberof mcadSelectionService
 *
 *
 * @return {boolean} wheather isWorkingContextHasPendingChanges in Active workspace.
 */
export let isWorkingContextHasPendingChanges = function() {
    let isWorkingContextHasPendingChangesInAW = appCtxSvc.ctx.aceActiveContext.context.workingContextObj &&
                            appCtxSvc.ctx.aceActiveContext.context.workingContextObj.props.awb0PendingChanges.dbValues[0] === '1';
    return isWorkingContextHasPendingChangesInAW;
};

/**
 * @memberof mcadSelectionService
 *
 *
 * @return {boolean} wheather isWorkingContextHasPendingChanges in Active workspace.
 */
export let isWorkingContextHasWriteAccess = function() {
    
    let isWorkingContextHasWriteAccessForUser = appCtxSvc.ctx.aceActiveContext.context &&
        appCtxSvc.ctx.aceActiveContext.context.modelObject.props.is_modifiable.dbValues[0]==='1';
    return isWorkingContextHasWriteAccessForUser;
};

/**
 * @memberof mcadSelectionService
 * @param {IModelObject} object - {IModelObject} to consider.
 *
 * @return {boolean} wheather isWorksetRevisionType opened in Active workspace.
 */
 export let isWorksetRevisionType = function( object ) {
    let isWorksetRevisionObjectType = object &&
                            object.modelType.typeHierarchyArray.indexOf( 'Fnd0WorksetRevision' ) >= 0;
    return isWorksetRevisionObjectType;
};
/**
 * @memberof mcadSelectionService
 * @param {IModelObject} object - {IModelObject} to consider.
 *
 * @return {boolean} wheather EBOM Workset object opened in Active workspace.
 */
export let isEBOMWorksetOpened = function( object ) {
    let eBOMWorksetToBlockForOpen = false;
    if ( object )
    {
        let isWorksetRevisionOpened = exports.isWorksetRevisionType ( object );
        if ( isWorksetRevisionOpened )
        {
            eBOMWorksetToBlockForOpen = object.props && object.props.fnd0StructureTypes && 
                                        object.props.fnd0StructureTypes.dbValues[0] === 'Engineering BOM';
        }
    }
    return eBOMWorksetToBlockForOpen;
};
/**
 * @memberof mcadSelectionService
 * @param {IModelObject} object - {IModelObject} to consider.
 * @param {String} hostType - {String} to host for Open Command.
 *
 * @return {String} wheather Error message displayed when User tries to load EBOM Workset in CATIA.
 */
export let showErrorMessageForEBOMWorkset = function( object, hostType ) {
    var resource = 'OpenInMCADMessages';
    var localTextBundle = localeSvc.getLoadedText( resource );
    
    var name = object.props.object_name ? object.props.object_name.dbValues[ 0 ] : object.props.type_name.uiValues[ 0 ];
    var errMessageForHost;
    switch ( hostType ) {
        case 'IPEM':
            errMessageForHost  = localTextBundle.eBOMWorksetNotSupportedIPEMMsg;
            break;
        case 'SEEC':
            errMessageForHost  = localTextBundle.eBOMWorksetNotSupportedSEECMsg;
            break;
        case 'SESE':
            errMessageForHost  = localTextBundle.eBOMWorksetNotSupportedSESEMsg;
            break;
        case 'SWIM':
            errMessageForHost  = localTextBundle.eBOMWorksetNotSupportedSWIMMsg;
            break;
        case 'TCAA':
            errMessageForHost  = localTextBundle.eBOMWorksetNotSupportedTCAAMsg;
            break;
        case 'TCAI':
            errMessageForHost  = localTextBundle.eBOMWorksetNotSupportedTCAIMsg;
            break;
        case 'TCIC':
            errMessageForHost  = localTextBundle.eBOMWorksetNotSupportedTCICMsg;
            break;
        case 'TCISC':
            errMessageForHost  = localTextBundle.eBOMWorksetNotSupportedTCISCMsg;
            break;
        case 'SEI':
            errMessageForHost  = localTextBundle.eBOMWorksetNotSupportedSEIMsg;
            break;
        case 'SEP':
            errMessageForHost  = localTextBundle.eBOMWorksetNotSupportedSEPMsg;
            break;
        default:
            errMessageForHost = localTextBundle.eBOMWorksetNotSupportedDEFAULTMsg;
            break;
    }
    var errMessage = errMessageForHost.replace( '{0}', name );
    messagingService.showError( errMessage );

    return errMessage;
};

export default exports = {
    getSupportedObjectsInNonAceMode,
    getSupportedObjectsInAceMode,
    getAwb0OccuranceObjectsInAceMode,
    getProductcontextInfoInAceMode,
    getsupportedDatasetSelectionList,
    getUnderlyingObject,
    getCtxObj,
    isObjectTypeEnabledForOpen,
    isSmartDiscoveryFiltersApplied,
    isAppSessionType,
    isWorkingContextHasPendingChanges,
    isWorkingContextHasWriteAccess,
    getSessionDisplayName,
    getWorkingContext,
    isWorksetRevisionType,
    isEBOMWorksetOpened,
    showErrorMessageForEBOMWorkset
};
