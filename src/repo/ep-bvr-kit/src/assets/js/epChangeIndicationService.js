// @<COPYRIGHT>@
// ==================================================
// Copyright 2021.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 * @module js/epChangeIndicationService
 */

import epLoadInputHelper from 'js/epLoadInputHelper';
import { constants as _epLoadConstants } from 'js/epLoadConstants';
import epLoadService from 'js/epLoadService';
import appCtxSvc from 'js/appCtxService';
import _ from 'lodash';
import epTableCellRenderer from 'js/epTableCellRenderer';
import awPromiseService from 'js/awPromiseService';
import iconSvc from 'js/iconService';
import epObjectPropertyCacheService from 'js/epObjectPropertyCacheService';
import viewModelObjectSvc from 'js/viewModelObjectService';
import propertyPolicySvc from 'soa/kernel/propertyPolicyService';
import { constants as epBvrConstants } from 'js/epBvrConstants';
import wiPMIConstants from 'js/wiPMIConstants';
import localeService from 'js/localeService';
import mfeModelUtil from 'js/utils/mfeModelUtils';
import mfeTooltipUtil from 'js/mfeGenericTooltipUtil';
const localizedMsgs = localeService.getLoadedText( 'changeIndicationMessages' );
import cdm from 'soa/kernel/clientDataModel';
import { includeComponent } from 'js/moduleLoader';
import { renderComponent } from 'js/declReactUtils';
import saveInputWriterService from 'js/saveInputWriterService';
import epSaveService from 'js/epSaveService';
import eventBus from 'js/eventBus';
import epTabsService from 'js/epTabsService';
import mfeTypeUtils from 'js/utils/mfeTypeUtils';

const childChangeIndication = 'indicatorImpacted16';
const childImpactedChangeIndication = 'indicatorContainsInnerMismatches16';
const CHANGE_PV_INDICATION = 'ChangeImpactedPVIndication';
const CHANGE_IMPACTED_INDICATION = 'ChangeImpactedIndication';
const TABLE_CELL_IMAGE_TOOLTIP_CLASS = 'AssignmentIndicationHiddenCellIcon';
const TABLE_CELL_IMAGE_VIEW = 'MfeTableCellImage';
const TOOLTIP_VIEW = 'MfeGenericTooltip';
const IMPACT_HANDLED_OBJECTS = 'ImpactHandledObjects';
const CHANGE_PV_IMPACTED_OBJECTS = 'changePVImpactedObjects';
const CHANGE_PART_IMPACTED_OBJECTS = 'changePartImpactedObjects';
const CHANGE_LOADED_PROCESS_INDICATION = 'ChangeLoadedProcessIndication';

let policyId;

/**
 *  Load Change Indication
 */
export function loadChangeIndication() {
    const awPromise = awPromiseService.instance;
    let affectedUIDs = [];
    const impactHandledUids = [];
    const epTaskPageContext = appCtxSvc.getCtx( 'epTaskPageContext' );
    let processContextUid = epTaskPageContext.loadedObject.uid;
    let isContextHasImpacted = false;
    policyId = propertyPolicySvc.register( {
        types: [ {
            name: epBvrConstants.IMAN_ITEM_BOP_LINE,
            properties: [ {
                name: epBvrConstants.BL_PARENT
            } ]
        } ]
    } );
    let srcObj = {
        tagName: 'sourceObject',
        attributeName: 'objectUid',
        attributeValue: epTaskPageContext.productStructure.uid
    };
    let targetObj = {
        tagName: 'targetObject',
        attributeName: 'objectUid',
        attributeValue: epTaskPageContext.loadedObject.uid
    };
    let addLoadParams = [];
    addLoadParams.push( srcObj );
    addLoadParams.push( targetObj );
    const loadTypeInputs = epLoadInputHelper.getLoadTypeInputs( _epLoadConstants.CHANGE_INDICATIONS, '', [ epBvrConstants.BL_PARENT ], '', addLoadParams );
    return epLoadService.loadObject( loadTypeInputs, false ).then( response => {
        //check if impacted parts has been changed
        let impactedPartDifferences = [];
        const previouslyAffectedUids = epObjectPropertyCacheService.getProperty( processContextUid, CHANGE_PART_IMPACTED_OBJECTS );
        const previouslyAffectedUidsDueToParts = previouslyAffectedUids !== '' ? previouslyAffectedUids.filter( objectUid => {
            return mfeTypeUtils.isOfTypes( cdm.getObject( objectUid ), [ epBvrConstants.MFG_BVR_PART ] );
        } ) : [];

        if( response.relatedObjectsMap ) {
            const mapOfKeyAndPropertyValue = {};
            Object.keys( response.relatedObjectsMap ).forEach( affectedUid => {
                if( affectedUid !== 'ImpactHandledItemRevs' ) {
                    const impactedChange = response.relatedObjectsMap[ affectedUid ].additionalPropertiesMap2.ChangeIndication ? response.relatedObjectsMap[ affectedUid ]
                        .additionalPropertiesMap2.ChangeIndication[ 0 ] : '';
                    isContextHasImpacted = impactedChange === 'Impacted' && isContextHasImpacted === false ? true : isContextHasImpacted;
                    affectedUIDs.push( affectedUid );
                    mapOfKeyAndPropertyValue[ affectedUid ] = impactedChange;
                } else {
                    impactHandledUids.push( ...response.relatedObjectsMap[ affectedUid ].additionalPropertiesMap2.childAssembly );
                }
            } );


            let newlyAffectedUidsDueToParts = [];
            newlyAffectedUidsDueToParts = affectedUIDs.filter( objectUid => {
                return mfeTypeUtils.isOfTypes( cdm.getObject( objectUid ), [ epBvrConstants.MFG_BVR_PART ] );
            } );

            let impactRemovedParts = previouslyAffectedUidsDueToParts.filter( item => !newlyAffectedUidsDueToParts.includes( item ) );
            let impactAddedToParts = newlyAffectedUidsDueToParts.filter( item => !previouslyAffectedUidsDueToParts.includes( item ) );
            impactedPartDifferences = [ ...impactAddedToParts, ...impactRemovedParts ];
            if( impactedPartDifferences.length > 0 ) {
                epObjectPropertyCacheService.setProperty( processContextUid, 'BOPImpact', true );
            }

            // check if PMIs has impact so we can use this to differentiate part and pmi impact
            let impactedPMIsOnly = [];
            impactedPMIsOnly = affectedUIDs.filter( objectUid => {
                return mfeTypeUtils.isOfTypes( cdm.getObject( objectUid ), [ wiPMIConstants.MCI_PMI_CHARACTERISTIC, wiPMIConstants.MCI_INSPECTION_REVISION ] );
            } );
            if( impactedPMIsOnly.length > 0 ) {
                epObjectPropertyCacheService.setPropertyForMultipleObjects( impactedPMIsOnly, 'ImpactedChangePMI', mapOfKeyAndPropertyValue );
            }

            // Checking impact on parts on clear/load impact indication so impact due to PV should not be affected and vice-versa
            epObjectPropertyCacheService.setPropertyForMultipleObjects( affectedUIDs, 'ImpactedChangePart', mapOfKeyAndPropertyValue );
            epObjectPropertyCacheService.setProperty( processContextUid, CHANGE_PART_IMPACTED_OBJECTS, affectedUIDs );
            epObjectPropertyCacheService.setProperty( processContextUid, CHANGE_IMPACTED_INDICATION, isContextHasImpacted );
            checkForImpactedPartAndUpdateChangeLoadedProcessIndicationProperty( affectedUIDs, epTaskPageContext );
            const impactHandledObjects = cdm.getObjects( impactHandledUids );
            epObjectPropertyCacheService.updateProperty( processContextUid, IMPACT_HANDLED_OBJECTS, impactHandledObjects );

            return awPromise.resolve( { response: affectedUIDs } );
        }
        if( previouslyAffectedUidsDueToParts.length > 0 ) {
            epObjectPropertyCacheService.setProperty( processContextUid, 'BOPImpact', true );
        }

        checkForImpactedPartAndUpdateChangeLoadedProcessIndicationProperty( affectedUIDs, epTaskPageContext );
        return awPromise.resolve();
    } );
}

/* This API sets ChangeLoadedProcessIndication property on loaded object after checking the impact due to all parts / PVS. */
function checkForImpactedPartAndUpdateChangeLoadedProcessIndicationProperty( affectedUIDs, epTaskPageContext ) {
    /* Check if loadedObject is impacted by either parts or PVs directly / indirectly. If it is Impacted / ChildImpacted
        then we need to set ChangeLoadedProcessIndication property which will be used to show Impacted Icon on Process and Editor tabs.
        This needs to be checked here only because when user toggles On / Off the assignment indication, only loadChangeIndication()
        is called everytime. So we need to check for PV impact as well. Otherwise it will show incorrect response.*/
    if ( affectedUIDs.length > 0 ) {
        const isLoadedObjectImpactedByPV = epObjectPropertyCacheService.getProperty( epTaskPageContext.loadedObject.uid, 'ImpactedChangePV' );
        if ( affectedUIDs.includes( epTaskPageContext.loadedObject.uid ) ) {
            epObjectPropertyCacheService.setProperty( epTaskPageContext.loadedObject.uid, CHANGE_LOADED_PROCESS_INDICATION, true );
        } else if ( isLoadedObjectImpactedByPV === 'Impacted' || isLoadedObjectImpactedByPV === 'ChildImpacted' ) {
            epObjectPropertyCacheService.setProperty( epTaskPageContext.loadedObject.uid, CHANGE_LOADED_PROCESS_INDICATION, true );
        } else {
            epObjectPropertyCacheService.clearPropertyKeyCache( epTaskPageContext.loadedObject.uid, CHANGE_LOADED_PROCESS_INDICATION );
        }
    } else {
        epObjectPropertyCacheService.clearPropertyKeyCache( epTaskPageContext.loadedObject.uid, CHANGE_LOADED_PROCESS_INDICATION );
    }
}

/**
 *  Load ProductView Indication
 */
export function loadProductViewChangeIndication() {
    let affectedUIDs = [];
    let isContextHasImpacted = false;
    const impactHandledUids = [];
    const epTaskPageContext = appCtxSvc.getCtx( 'epTaskPageContext' );
    let processContextUid = epTaskPageContext.loadedObject.uid;

    let srcObj = {
        tagName: 'sourceObject',
        attributeName: 'objectUid',
        attributeValue: epTaskPageContext.productStructure.uid
    };
    let targetObj = {
        tagName: 'targetObject',
        attributeName: 'objectUid',
        attributeValue: epTaskPageContext.loadedObject.uid
    };
    let addLoadParams = [];
    addLoadParams.push( srcObj );
    addLoadParams.push( targetObj );

    const loadTypeInputs = epLoadInputHelper.getLoadTypeInputs( _epLoadConstants.PRODUCT_VIEW_CHANGE_INDICATIONS, '', [ epBvrConstants.BL_PARENT ], '', addLoadParams );
    return epLoadService.loadObject( loadTypeInputs, false ).then( response => {
        if( response.relatedObjectsMap ) {
            const mapOfKeyAndPropertyValue = {};
            Object.keys( response.relatedObjectsMap ).forEach( affectedUid => {
                if( affectedUid !== 'ImpactHandledPVs' ) {
                    const impactedChange = response.relatedObjectsMap[ affectedUid ].additionalPropertiesMap2.ChangeIndication ? response.relatedObjectsMap[ affectedUid ]
                        .additionalPropertiesMap2.ChangeIndication[ 0 ] : '';
                    isContextHasImpacted = impactedChange === 'Impacted' && isContextHasImpacted === false ? true : isContextHasImpacted;
                    affectedUIDs.push( affectedUid );
                    mapOfKeyAndPropertyValue[ affectedUid ] = impactedChange;
                } else {
                    impactHandledUids.push( ...response.relatedObjectsMap[ affectedUid ].additionalPropertiesMap2.childAssembly );
                }
            } );
            // Checking impact on parts on clear/load impact indication so impact due to PV should not be affected and vice-versa
            epObjectPropertyCacheService.setPropertyForMultipleObjects( affectedUIDs, 'ImpactedChangePV', mapOfKeyAndPropertyValue );
            epObjectPropertyCacheService.setProperty( processContextUid, CHANGE_PV_INDICATION, isContextHasImpacted );
            epObjectPropertyCacheService.setProperty( processContextUid, CHANGE_PV_IMPACTED_OBJECTS, affectedUIDs );
            checkForImpactedPVAndUpdateChangeLoadedProcessIndicationProperty( affectedUIDs, epTaskPageContext );
            const impactHandledObjects = cdm.getObjects( impactHandledUids );
            epObjectPropertyCacheService.updateProperty( processContextUid, IMPACT_HANDLED_OBJECTS, impactHandledObjects );
        }
        checkForImpactedPVAndUpdateChangeLoadedProcessIndicationProperty( affectedUIDs, epTaskPageContext );
    } );
}

/* This API sets ChangeLoadedProcessIndication property on loaded object after checking the impact due to all parts / PVS. */
function checkForImpactedPVAndUpdateChangeLoadedProcessIndicationProperty( affectedUIDs, epTaskPageContext ) {
    /* Check if loadedObject is impacted by either parts or PVs directly / indirectly. If it is Impacted / ChildImpacted
            then we need to set ChangeLoadedProcessIndication property which will be used to show Impacted Icon on Process and Editor tabs.
            This needs to be checked here because when user clicks on Calculate Impact on Product Views button, loadProductViewChangeIndication()
            is called and response may not include processes or operations impacted due to parts only. Hence we need to check for Part impact as well.
            Otherwise it will show incorrect response. */
    if ( affectedUIDs.length > 0 ) {
        const isLoadedObjectImpactedByPart = epObjectPropertyCacheService.getProperty( epTaskPageContext.loadedObject.uid, 'ImpactedChangePart' );
        if ( affectedUIDs.includes( epTaskPageContext.loadedObject.uid ) ) {
            epObjectPropertyCacheService.setProperty( epTaskPageContext.loadedObject.uid, CHANGE_LOADED_PROCESS_INDICATION, true );
        } else if ( isLoadedObjectImpactedByPart === 'Impacted' || isLoadedObjectImpactedByPart === 'ChildImpacted' ) {
            epObjectPropertyCacheService.setProperty( epTaskPageContext.loadedObject.uid, CHANGE_LOADED_PROCESS_INDICATION, true );
        } else {
            epObjectPropertyCacheService.clearPropertyKeyCache( epTaskPageContext.loadedObject.uid, CHANGE_LOADED_PROCESS_INDICATION );
        }
    }
}

/**
 * This method updates impact indication property.
 * @param { string } inputObjectUid : Input Object Uid
 * @param { array } impactClearedFor : part/PV
 * @returns {promise} : promise
 */
export async function updateChangeIndicationObjectPropertyCache( inputObjectUid, impactClearedFor ) {
    const epTaskPageContext = appCtxSvc.getCtx( 'epTaskPageContext' );
    const processContextUid = epTaskPageContext.loadedObject.uid;
    const previouslyAffectedUidsDueToParts = epObjectPropertyCacheService.getProperty( processContextUid, CHANGE_PART_IMPACTED_OBJECTS );
    const previouslyAffectedUidsDueToPVs = epObjectPropertyCacheService.getProperty( processContextUid, CHANGE_PV_IMPACTED_OBJECTS );
    const promises = [];
    if( impactClearedFor.includes( 'part' ) ) {
        previouslyAffectedUidsDueToParts !== '' && previouslyAffectedUidsDueToParts.forEach( ( affecteUid ) => {
            if( !previouslyAffectedUidsDueToPVs.includes( affecteUid ) ) { epObjectPropertyCacheService.clearPropertyKeyCache( affecteUid, epBvrConstants.CHANGE_INDICATION, true ); }
            epObjectPropertyCacheService.clearPropertyKeyCache( affecteUid, 'ImpactedChangePart', true );
        } );
        if( previouslyAffectedUidsDueToParts.length > 0 ) {
            eventBus.publish( 'epObjectPropertyCache.ImpactedChangePartUpdated' );
        }
        epObjectPropertyCacheService.removeProperty( processContextUid, CHANGE_PART_IMPACTED_OBJECTS, inputObjectUid );
        const promiseForPartIndications = loadChangeIndication();
        promises.push( promiseForPartIndications );
    }
    if( impactClearedFor.includes( 'PV' ) ) {
        previouslyAffectedUidsDueToPVs !== '' && previouslyAffectedUidsDueToPVs.forEach( ( affecteUid ) => {
            if( !previouslyAffectedUidsDueToParts.includes( affecteUid ) ) { epObjectPropertyCacheService.clearPropertyKeyCache( affecteUid, epBvrConstants.CHANGE_INDICATION, true ); }
            epObjectPropertyCacheService.clearPropertyKeyCache( affecteUid, 'ImpactedChangePV', true );
        } );
        if( previouslyAffectedUidsDueToPVs.length > 0 ) {
            eventBus.publish( 'epObjectPropertyCache.ImpactedChangePVUpdated' );
        }
        epObjectPropertyCacheService.removeProperty( processContextUid, CHANGE_PV_IMPACTED_OBJECTS, inputObjectUid );
        const promiseForPVIndications = loadProductViewChangeIndication();
        promises.push( promiseForPVIndications );
    }
    return Promise.all( promises );
}

/**
 * This method clears cached data once Indication toggle is turned off.
 * @param {Boolean} indicationMode : Assignment Indication toggle on/off
 * @param { String } key: input for epReloadService.unregisterReloadInput
 */
export function destroy( indicationMode, affectedUids ) {
    if( !indicationMode && Array.isArray( affectedUids ) ) {
        affectedUids.forEach( ( contextObject ) => {
            if( contextObject && contextObject.uid ) {
                epObjectPropertyCacheService.clearPropertyKeyCache( contextObject.uid, epBvrConstants.CHANGE_INDICATION );
                epObjectPropertyCacheService.clearPropertyKeyCache( contextObject.uid, 'ImpactedChangePart', true );
                epObjectPropertyCacheService.clearPropertyKeyCache( contextObject.uid, 'ImpactedChangePV', true );
            } else {
                epObjectPropertyCacheService.clearPropertyKeyCache( contextObject, epBvrConstants.CHANGE_INDICATION );
                epObjectPropertyCacheService.clearPropertyKeyCache( contextObject, 'ImpactedChangePart', true );
                epObjectPropertyCacheService.clearPropertyKeyCache( contextObject, 'ImpactedChangePV', true );
            }
        } );
        propertyPolicySvc.unregister( policyId );
    }
}

/**
 * This method clears cached data once Indication toggle is turned off.
 * @param {Boolean} indicationMode : Assignment Indication toggle on/off
 * @param { String } key: input for epReloadService.unregisterReloadInput
 */
export function clearImpactedChangePartCache( ) {
    const epTaskPageContext = appCtxSvc.getCtx( 'epTaskPageContext' );
    let processContextUid = epTaskPageContext.loadedObject.uid;
    const affectedUids = epObjectPropertyCacheService.getProperty( processContextUid, CHANGE_PART_IMPACTED_OBJECTS );
    if( Array.isArray( affectedUids ) ) {
        affectedUids.forEach( ( contextObject ) => {
            if( contextObject && contextObject.uid ) {
                epObjectPropertyCacheService.clearPropertyKeyCache( contextObject.uid, epBvrConstants.CHANGE_INDICATION, true );
                epObjectPropertyCacheService.clearPropertyKeyCache( contextObject.uid, 'ImpactedChangePart', true );
            } else {
                epObjectPropertyCacheService.clearPropertyKeyCache( contextObject, epBvrConstants.CHANGE_INDICATION, true );
                epObjectPropertyCacheService.clearPropertyKeyCache( contextObject, 'ImpactedChangePart', true );
            }
        } );
        epObjectPropertyCacheService.clearPropertyKeyCache( processContextUid, 'BOPImpact', true );

        propertyPolicySvc.unregister( policyId );
    }
}

/**
 * This method clears cached data once Indication toggle is turned off.
 * @param {Boolean} indicationMode : Assignment Indication toggle on/off
 * @param { String } key: input for epReloadService.unregisterReloadInput
 */
export function clearImpactedChangePVCache( ) {
    const epTaskPageContext = appCtxSvc.getCtx( 'epTaskPageContext' );
    let processContextUid = epTaskPageContext.loadedObject.uid;
    const affectedUids = epObjectPropertyCacheService.getProperty( processContextUid, CHANGE_PV_IMPACTED_OBJECTS );
    if( Array.isArray( affectedUids ) ) {
        affectedUids.forEach( ( contextObject ) => {
            if( contextObject && contextObject.uid ) {
                epObjectPropertyCacheService.clearPropertyKeyCache( contextObject.uid, epBvrConstants.CHANGE_INDICATION, true );
                epObjectPropertyCacheService.clearPropertyKeyCache( contextObject.uid, 'ImpactedChangePV', true );
            } else {
                epObjectPropertyCacheService.clearPropertyKeyCache( contextObject, epBvrConstants.CHANGE_INDICATION, true );
                epObjectPropertyCacheService.clearPropertyKeyCache( contextObject, 'ImpactedChangePV', true );
            }
        } );
        propertyPolicySvc.unregister( policyId );
    }
}

/**
 * Get the property from objectCache for each affected parts
 * @param {Object} contextUids - all consume parts
 * @param {Object} selectedContext - selected parent from process view
 */
export function getProperties( contextUids, selectedContext ) {
    let impactConsumeParts = [];
    if( _.isArray( contextUids ) ) {
        contextUids.forEach( ( contextUid ) => {
            const Object = epObjectPropertyCacheService.getProperty( contextUid, epBvrConstants.CHANGE_INDICATION );
            if( Object ) {
                impactConsumeParts.push( contextUid );
            }
        } );
        if( impactConsumeParts.length > 0 ) {
            epObjectPropertyCacheService.setProperty( selectedContext.uid, epBvrConstants.CHANGE_PART_INDICATION,
                impactConsumeParts );
        }
    }
    return impactConsumeParts.length > 0 ? impactConsumeParts : '';
}

/**
 * This method takes Array of VMOs and updates each VMO's changeIndicationProp value.
 * @param { ObjectArray } vmos: ViewModelObjects to update
 * @param { Boolean } toggleIndicationValue: If Indication toggle is on/off
 * @param { String } propertyValue: based on this vmo property decide change indication state
 */
export function updateChangeIndicationPropertyOnVmos( vmos, toggleIndicationValue, propertyValue ) {
    let isInputObjectImpacted = false;
    if( _.isArray( vmos ) ) {
        vmos.forEach( ( vmo ) => {
            let vmoUpdated = updateIndicationMatchPropertyOnVmo( vmo, toggleIndicationValue, propertyValue );
            isInputObjectImpacted = vmoUpdated === true && isInputObjectImpacted === false ? true : isInputObjectImpacted;
        } );
    }
    return isInputObjectImpacted;
}

/**
 * updateIndicationMatchPropertyOnVmo
 * @param {*} vmo
 * @param {*} toggleIndicationValue
 * @param {*} propertyValue
 */
export function updateIndicationMatchPropertyOnVmo( vmo, toggleIndicationValue, propertyValue ) {
    let imageName;
    let indicator = {
        tooltip: '',
        image: '',
        matchType: ''
    };
    let resource = 'changeIndicationMessages';
    let localTextBundle = localeService.getLoadedText( resource );
    let impactedMsg = [];
    let childImpactedMsg = [];
    let childmsg;

    let trackingCNUid = appCtxSvc.getCtx( 'state' ).params.tracking_cn;
    if( trackingCNUid ) {
        let impactedCnMsg = localTextBundle.impactedIndicationTooltipFirstText;
        let childImpactedCnMsg = localTextBundle.childImpactedChangeIndicationTooltipSecondText;
        let tracking_cn = cdm.getObject( trackingCNUid );
        let cnName = tracking_cn && tracking_cn.props.object_string ? tracking_cn.props.object_string.uiValues[ 0 ] : '';
        let msg = impactedCnMsg.replace( '{0}', cnName );
        childmsg = childImpactedCnMsg.replace( '{0}', cnName );
        impactedMsg.push( msg );
    }

    impactedMsg.push(
        localTextBundle.impactedIndicationTooltipSecondText, localTextBundle.impactedIndicationTooltipThirdText );

    childImpactedMsg.push(
        localTextBundle.childImpactedChangeIndicationTooltipFirstText, childmsg );

    vmo.chnageIndicationProp = [];
    const changeIndicationProp = {
        value: [],
        displayValue: '',
        propType: 'OBJECTARRAY',
        isArray: true,
        displayName: 'changeIndicationProp'
    };
    vmo.props.changeIndicationProp = viewModelObjectSvc.constructViewModelProperty( changeIndicationProp, 'changeIndicationProp', vmo, false );
    // Checking impact on parts on clear/load impact indication so impact due to PV should not be affected and vice-versa
    let result = [];
    result.push( epObjectPropertyCacheService.getProperty( vmo.uid, 'ImpactedChangePart' ) );
    result.push( epObjectPropertyCacheService.getProperty( vmo.uid, 'ImpactedChangePV' ) );
    let changeIndicationType = result.includes( 'ChildImpacted' ) ? 'ChildImpacted' : '';
    changeIndicationType = result.includes( 'Impacted' ) ? 'Impacted' : changeIndicationType;

    if( toggleIndicationValue ) {
        if( changeIndicationType === 'ChildImpacted' ) {
            imageName = iconSvc.getTypeIconFileUrl( childImpactedChangeIndication );
            indicator.image = imageName + '.svg';
            indicator.tooltip = childImpactedMsg;
            indicator.changeType = 'ChildImpacted';
        }

        if( changeIndicationType === 'Impacted' ) {
            imageName = iconSvc.getTypeIconFileUrl( childChangeIndication );
            indicator.image = imageName + '.svg';
            indicator.tooltip = impactedMsg;
            indicator.changeType = 'Impacted';
        }
    } else {
        indicator.image = '';
    }
    vmo.props.changeIndicationProp.value.push( indicator );

    return indicator.image !== '';
}

/**
 * Render change Indication on cell.
 *
 * @param {Object} vmo - the vmo for the cell
 * @param {DOMElement} containerElement - the container element
 */
export function rendererForChangeIndication( vmo, containerElement ) {
    if( !containerElement ) {
        return;
    }
    let changeIndicationProp;
    let contextObject = {};
    if( vmo.props && vmo.props.changeIndicationProp && vmo.props.changeIndicationProp.value.length > 0 ) {
        changeIndicationProp = vmo.props.changeIndicationProp.value[ 0 ];
        contextObject.reference = mfeModelUtil.getUniqueIdFromVmo( vmo.uid );
        contextObject.changeType = changeIndicationProp.changeType;
        contextObject.tooltip = changeIndicationProp.tooltip;
    }

    const iconId = changeIndicationProp && changeIndicationProp.image ? changeIndicationProp.image : '';
    if( iconId !== null ) {
        contextObject.reference = containerElement;
        contextObject.popupReferenceElement = containerElement.parentElement;
        const tooltipData = getTooltipData( contextObject );
        const props = {
            imageSrc: iconId,
            tooltipView: TOOLTIP_VIEW,
            tooltipData,
            isClickable: false
        };
        const imageElement = includeComponent( TABLE_CELL_IMAGE_VIEW, props );
        renderComponent( imageElement, containerElement );
    }
}

function getTooltipData( contextObject ) {
    let title = '';
    let messages = '';
    switch ( contextObject.changeType ) {
        case 'Impacted':
            title = localizedMsgs.changeIndicationTooltipTitle;
            messages = contextObject.tooltip;
            break;
        case 'ChildImpacted':
            title = localizedMsgs.changeIndicationTooltipChildTitle;
            messages = contextObject.tooltip;
            break;
    }
    return {
        extendedTooltip: {
            title,
            messages,
            className: TABLE_CELL_IMAGE_TOOLTIP_CLASS
        }
    };
}

/**
 * show Tooltip On Hover Of Cell Icon.
 *
 * @param { Object } contextObject - the vmo for the cell
 * @param { Boolean } showTooltip - true/false
 */
function showTooltipOnHoverOfCellIcon( contextObject, showTooltip ) {
    if( showTooltip ) {
        let tooltipArgs = {
            title: '',
            instruction: ''
        };
        switch ( contextObject.changeType ) {
            case 'ChildImpacted':
                tooltipArgs.title = localizedMsgs.changeIndicationTooltipChildTitle;
                tooltipArgs.messages = contextObject.tooltip;
                tooltipArgs.className = 'aw-ep-changeTooltip';
                break;
            case 'Impacted':
                tooltipArgs.title = localizedMsgs.changeIndicationTooltipTitle;
                tooltipArgs.messages = contextObject.tooltip;
                tooltipArgs.className = 'aw-ep-changeTooltip';
                break;
        }
        if( tooltipArgs.title ) {
            mfeTooltipUtil.displayCellIconIndicationTooltip( contextObject.reference, tooltipArgs );
        }
    } else {
        mfeTooltipUtil.hideCellIconIndicationTooltip();
    }
}

/**
 * Update the ECNInfo from the tracking changes on chip
 * @param { Object } data
 * @param { Object } trackingCnObj
 */
export function updateECNInfoOnChip( trackingCnObj ) {
    if( trackingCnObj && trackingCnObj.props ) {
        appCtxSvc.updatePartialCtx( 'epTaskPageContext.activeCNName', trackingCnObj.props.object_string.uiValues[ 0 ] );
        return {
            ecnName: trackingCnObj.props.object_string.uiValues[ 0 ],
            isCNReadonly: trackingCnObj.props.is_modifiable.dbValues[ 0 ] === '0',
            iconId: 'indicatorChipTrackingChanges'
        };
    }
}

/**
 *
 * @param {Object} targetObj - the target object to merge to
 * @param {Object} key - key to delete
 */
export function deleteKey( targetObj, key ) {
    delete targetObj[ key ];
}
/**

 * Renderer for changeIndication column header
 *
 * @param {DOMElement} containerElement - the icon container element
 * @param {String} columnField - column field name
 * @param {Object} tooltip - tooltip object
 * @param {Object} column - column object
 */
export function changeIndicationHeaderRenderer( containerElement, columnField, tooltip, column ) {
    epTableCellRenderer.columnHeaderIndicationRenderer( containerElement, columnField, column );
}

/**
 * Calculate if selection contains impacted part
 *
 * @param {ObjectArray} vmos - the vmo for the cell
 * @returns {boolean} : If selection contains impacted part
 */
export function calculateImpactForSelection( vmos ) {
    if ( vmos ) {
        let  handleImpact = false;
        const loadedObject = appCtxSvc.getCtx( 'epTaskPageContext' ).loadedObject;
        const impactedOnlyObjects = vmos.filter( vmo => {
            const missingInSrcObject = epObjectPropertyCacheService.getProperty( loadedObject.uid, 'accountabilityResponse' ).missingInSrc;
            if( missingInSrcObject && missingInSrcObject.includes( cdm.getObject( vmo.uid ) ) ) {
                handleImpact = false;
                return handleImpact;
            }
            const changeInSrc = epObjectPropertyCacheService.getProperty( vmo.uid, 'ChangeIndication' );
            if( changeInSrc && changeInSrc[ 0 ] === 'Impacted' ) {
                handleImpact = true;
                return handleImpact;
            }
            return handleImpact;
        } );
        return impactedOnlyObjects.length > 0;
    }
}

/**
 * This function checks if inputObject is impacted by parts.
 * If impacted, it sets the indicatorImpacted icon on Parts tab. If not impacted, then it removes the icon on Parts tab.
 * @param { String } inputObjectUid uid of the input object of Parts tab
 * @param { Object } contentPanelData contentPanelData of EpDetailsArea
 * @param { String } tabKey tabKey on which icon needs to be updated
 * @param { String } iconName name of the icon to be added
 * @param { String } isIndicationToggleOn boolean which tells if assignment indication toggle is on or off
 * @returns contentPanelData of EpDetailsArea
 */
export function getChangeIndicationDataAndSetResetChangeIndicationIconOnPartsTab( inputObjectUid, contentPanelData, tabKey, iconName, isIndicationToggleOn ) {
    const selectedNode = cdm.getObject( inputObjectUid );
    const consumedPartsUids = selectedNode?.props?.Mfg0all_material?.dbValues;
    let impactStatuses = [];
    consumedPartsUids.forEach( function( partUid ) {
        impactStatuses.push( epObjectPropertyCacheService.getProperty( partUid, 'ImpactedChangePart' ) );
    } );
    if( impactStatuses.includes( 'Impacted' ) && isIndicationToggleOn ) {
        contentPanelData = epTabsService.setIconOnTab( contentPanelData, tabKey, true, iconName );
    }else if( !impactStatuses.includes( 'Impacted' ) || !isIndicationToggleOn ) {
        contentPanelData = epTabsService.setIconOnTab( contentPanelData, tabKey, false );
    }

    return contentPanelData;
}

let exports;
export default exports = {
    loadChangeIndication,
    loadProductViewChangeIndication,
    updateIndicationMatchPropertyOnVmo,
    updateChangeIndicationPropertyOnVmos,
    rendererForChangeIndication,
    destroy,
    clearImpactedChangePartCache,
    clearImpactedChangePVCache,
    getProperties,
    updateECNInfoOnChip,
    deleteKey,
    changeIndicationHeaderRenderer,
    updateChangeIndicationObjectPropertyCache,
    calculateImpactForSelection,
    getChangeIndicationDataAndSetResetChangeIndicationIconOnPartsTab
};
