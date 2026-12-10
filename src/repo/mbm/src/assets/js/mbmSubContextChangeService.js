// @<COPYRIGHT>@
// ==================================================
// Copyright 2021.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@
import appCtxService from 'js/appCtxService';
import eventBus from 'js/eventBus';
import cdm from 'soa/kernel/clientDataModel';
import soaService from 'soa/kernel/soaService';
import { constants as mbmConstants } from 'js/mbmConstants';
import tileInstance from 'js/epChangeSummaryTileInstance';
import awPromiseSvc from 'js/awPromiseService';
import inputHelper from 'js/epLoadInputHelper';
import dataMgmtService from 'soa/dataManagementService';
import AwPromiseService from 'js/awPromiseService';
import listBoxService from 'js/listBoxService';
import mbmAlignmentInitializationService from 'js/mbmAlignmentInitializationService';
import AwStateService from 'js/awStateService';
import mbmUtils from 'js/mbmUtils';
/**
 * @module js/mbmSubContextChangeService
 */

/**
 * @param {Object} mbmContext mbmContext
 * @param {Object} cspContext cspContext
 * @param {String} contextKey contextKey
 * @param {Array} selectedScopes selectedScopes
 * @returns {Promise} promise
 */
function loadSubContexChangeDetails( { mbmContext, cspContext, contextKey, selectedScopes } ) {
    updateSubContexChangeDetailsInput( mbmContext, cspContext, contextKey );
    let cnAssScope = mbmUtils.getContextValue( cspContext, mbmConstants.MBM_SUBCOTEXT_CHANGE_INFO );
    cnAssScope = cnAssScope || {};
    let sourceUid = cnAssScope.sourceUid;
    let sourcePciUid = cnAssScope.sourcePciUid;
    let targetUid = cnAssScope.targetUid;
    let targetPciUid = cnAssScope.targetPciUid;
    let cnUid = cnAssScope.changeNoticeUid;
    let cnRecords = cnAssScope.changeRecordIdentifiers;
    let deferred = awPromiseSvc.instance.defer();
    let isLoadingInProgress = mbmUtils.getContextValue( cspContext, 'isLoadingInProgress' );
    let isSubContextDataLoaded = mbmUtils.getContextValue( cspContext, 'isSubContextDataLoaded' );
    if ( sourceUid && targetUid && cnRecords && cnRecords && !isLoadingInProgress && !isSubContextDataLoaded ) {
        mbmUtils.updateValueToContext( cspContext, mbmUtils.getValueToUpdate( true, 'isLoadingInProgress' ) );
        let input = getSoaInput( sourceUid, sourcePciUid, targetUid, targetPciUid, cnUid, cnRecords );
        soaService.post( 'Internal-MfgBvrCore-2015-03-DataManagement', 'loadObjectData3', input ).then( function( response ) {
            let additionalPropertiesMap = getAdditionalPropsMap( response );
            if ( selectedScopes ) {
                //check addcase
                let foundScope = null;
                selectedScopes.forEach( function( scopeUid ) {
                    if ( !foundScope ) {
                        foundScope = additionalPropertiesMap[scopeUid];
                        if ( foundScope ) {
                            resetChangeSummaryInfo( cspContext );
                        }
                    }
                } );
            }

            eventBus.publish( 'mbm.subContextChangeDetailsLoadedEvent', additionalPropertiesMap );
            deferred.resolve( additionalPropertiesMap );
            let objToUpdate = {
                isLoadingInProgress:false,
                isSubContextDataLoaded:true
            };
            mbmUtils.updateValueToContext( cspContext, objToUpdate );
        } );
    } else {
        deferred.resolve();
    }
    return deferred.promise;
}


/**
 * Reload subcontext details on add or remove subcontext(assignment domain scope)
 * @param {Object} mbmContext cspContext,
 * @param {Object} cspContext cspContext,
 * @param {Object} selectedScopes selectedScopes
 * @returns {Promise} promise promise
 */
function reloadSubContexChangeDetails( mbmContext, cspContext ) {
    mbmUtils.updateValueToContext( cspContext, { isSubContextDataLoaded: false } );
    const selectedScopes = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_SELECTED_SCOPE )[mbmConstants.MBOM_CONTEXT];
    if ( selectedScopes ) {
        cspContext.changeSummaries.forEach( function( changeSummary ) {
            let foundScope = selectedScopes.find( function( sUid ) {
                return changeSummary.scopeUids && changeSummary.scopeUids.indexOf( sUid ) > -1;
            } );

            if ( foundScope && foundScope.length > 0 ) {
                resetChangeSummaryInfo( cspContext );
            }
        } );
    }

    return loadSubContexChangeDetails( { mbmContext: mbmContext, contextKey: null, cspContext: cspContext, selectedScopes: selectedScopes } );
}

/**
 *
 * @param {Object} cspContext cspContext
 */
function resetChangeSummaryInfo( cspContext ) {
    let objToUpdate = {
        isLoadingComplete:false,
        isSubContextChangeLoaded:true,
        infocusTileCount:0,
        outfocusTileCount:0,
        noAssignmentScopeCount:0
    };
    let changeSummaries = mbmUtils.getContextValue( cspContext, 'changeSummaries' );
    changeSummaries.forEach( function( changeSummary ) {
        delete changeSummary.scopeUids;
        tileInstance.setTileDisable( changeSummary, false );
        tileInstance.setTileHandle( changeSummary, false );
    } );
    objToUpdate.changeSummaries = changeSummaries;
    mbmUtils.updateValueToContext( cspContext, objToUpdate );
}
/**
 * @param {String} sourceUid source uid
 * @param {String} sourcePciUid sourcePciUid
 * @param {String} targetUid target uid
 *  @param {String} targetPciUid target uid
 * @param {String} cnUid change notice uid
 * @param {Array} cnRecords array of change record details
 * @returns {Object} soa input of loadObjectData3
 */
function getSoaInput( sourceUid, sourcePciUid, targetUid, targetPciUid, cnUid, cnRecords ) {
    let inputTypeLoad = inputHelper.getLoadTypeInputs( [ mbmConstants.MBM_SUBCONTEXT_CHANGE_DETAILS ], null, null );

    inputTypeLoad[0].sourceObject = sourceUid;
    inputTypeLoad[0].targetObject = targetUid;
    let additionalProp = [ {
        tagName: 'changeNoticeRev',
        attributeName: 'uid',
        attributeValue: cnUid
    },
    {
        tagName: 'changeRecords',
        attributeName: 'changeRecordIdentifiers',
        attributeValue: cnRecords
    }
    ];
    inputTypeLoad[0].additionalLoadParams = additionalProp;
    let input = inputHelper.getLoadInputJSON( inputTypeLoad );
    let session = input.sections.find( function( obj ) { return obj.sectionName === 'session'; } );
    session.dataEntries[0].entry.ebomPCI = {
        nameToValuesMap: {
            uid: [ sourcePciUid ]
        }
    };
    session.dataEntries[0].entry.mbomPCI = {
        nameToValuesMap: {
            uid: [ targetPciUid ]
        }
    };
    return input;
}
/**
 * Get prop map infor from given response
 * @param {Object} response response of loadObjectData3 soa
 * @return {Object} prop map
 */
let getAdditionalPropsMap = function( response ) {
    return response.relatedObjectsMap && response.relatedObjectsMap.SubContextChangeRecordDetails ? response.relatedObjectsMap.SubContextChangeRecordDetails.additionalPropertiesMap2 : null;
};

/**
 * @param {Object} mbmContext  mbmContext
 * @param {Object} cspContext  cspContext
 * @param {String} contextKey view key
 */
function updateSubContexChangeDetailsInput( mbmContext, cspContext, contextKey ) {
    let sourceContextKey = appCtxService.getCtx( mbmConstants.MBM_SPLIT_VIEW )[0];
    let targetContextKey = appCtxService.getCtx( mbmConstants.MBM_SPLIT_VIEW )[1];
    let subContextInfo = mbmUtils.getContextValue( cspContext, mbmConstants.MBM_SUBCOTEXT_CHANGE_INFO );
    subContextInfo = subContextInfo || {};
    let topLineUid = getTopLineUId( mbmContext, contextKey );
    let pciUid = getPCIUid( mbmContext, contextKey );
    if ( contextKey === sourceContextKey ) {
        if ( topLineUid ) {
            subContextInfo.sourceUid = topLineUid;
        }

        if ( pciUid ) {
            subContextInfo.sourcePciUid = pciUid;
        }
    }

    if ( contextKey === targetContextKey ) {
        if ( topLineUid ) {
            subContextInfo.targetUid = topLineUid;
        }

        if ( pciUid ) {
            subContextInfo.targetPciUid = pciUid;
        }
    }
    const changeNoticeInfo = mbmUtils.getContextValue( cspContext, 'changeNoticeInfo' );
    if ( changeNoticeInfo ) {
        if ( changeNoticeInfo.changeNoticeRev && changeNoticeInfo.changeNoticeRev.uid ) {
            subContextInfo.changeNoticeUid = changeNoticeInfo.changeNoticeRev.uid;
        }

        if ( changeNoticeInfo.changeRecords ) {
            let changeRecordIdentifiers = [];
            changeNoticeInfo.changeRecords.forEach( function( cnRecord ) {
                let occuid = cnRecord.occurrence ? cnRecord.occurrence : '';
                changeRecordIdentifiers.push( getChangeRecordIdentifier( cnRecord.childRev, cnRecord.parentRev, occuid, cnRecord.changeType ) );
            } );
            subContextInfo.changeRecordIdentifiers = changeRecordIdentifiers;
        }
    }
    let objToUpdate = mbmUtils.getValueToUpdate( subContextInfo, mbmConstants.MBM_SUBCOTEXT_CHANGE_INFO );
    mbmUtils.updateValueToContext( cspContext, objToUpdate );
}

/**
 * @param {Object} mbmContext mbmContext
 * @param {Object} cspContext cspContext
 * @param {Object} subCtxChangeDetails subCtxChangeDetails
 */
function updateSubContextChangeDetails( mbmContext, cspContext, subCtxChangeDetails, mbmEnableBomFilteringPref ) {
    let scopeUids = Object.keys( subCtxChangeDetails );
    let noAssignmentScopeCount = 0;
    let changeSummaries = mbmUtils.getContextValue( cspContext, 'changeSummaries' );
    changeSummaries.forEach( function( changeSummary ) {
        let parentUid = changeSummary.parent.uid && changeSummary.parent.uid !== cdm.NULL_UID ? changeSummary.parent.uid : '';
        let changeSummaryContext = getChangeRecordIdentifier( changeSummary.vmo.uid, parentUid, changeSummary.occurrenceUid, changeSummary.changeType.intType );

        scopeUids.forEach( function( scopeUid ) {
            let changeRecordDetails = subCtxChangeDetails[scopeUid];
            if ( changeRecordDetails.indexOf( changeSummaryContext ) > -1 ) {
                if ( scopeUid === mbmConstants.MBM_NO_ASSIGNMENT_SCOPE ) {
                    tileInstance.setTileDisable( changeSummary, !mbmEnableBomFilteringPref );
                    tileInstance.setTileHandle( changeSummary, false );
                    noAssignmentScopeCount++;
                } else {
                    if ( !changeSummary.scopeUids ) {
                        changeSummary.scopeUids = [ scopeUid ];
                    } else if ( changeSummary.scopeUids.indexOf( scopeUid ) === -1 ) {
                        changeSummary.scopeUids.push( scopeUid );
                    }
                }
            }
        } );
    } );
    let objToUpdate = {
        noAssignmentScopeCount:noAssignmentScopeCount,
        isSubContextChangeLoaded:true
    };
    if ( !mbmContext[ mbmConstants.MBM_FOCUS_MODE] ) {
        objToUpdate.changeSummaries = changeSummaries;
        objToUpdate.isLoadingComplete = true;
        mbmUtils.updateValueToContext( cspContext, objToUpdate );
    } else {
        mbmUtils.updateValueToContext( cspContext, objToUpdate );
        let selectedScpoe = mbmContext[mbmConstants.MBM_SELECTED_SCOPE][mbmConstants.MBOM_CONTEXT];
        updateSelectedSubContext( mbmContext, cspContext, selectedScpoe );
    }
}

/**
 * @param {Object} mbmContext mbmContext
 * @param {Object} cspContext cspContext
 * @param {Array} selectedSubContexts  selectedSubContexts
 */
function updateSelectedSubContext( mbmContext, cspContext, selectedSubContexts ) {
    let changeSummaries = cspContext ? mbmUtils.getContextValue( cspContext, 'changeSummaries' ) : null;
    if ( changeSummaries ) {
        let objToUpdate = {
            isLoadingComplete:false
        };
        let infocusTileCount = 0;
        let outfocusTileCount = 0;
        let selectedScopeUids = [];
        if ( selectedSubContexts ) {
            selectedScopeUids = selectedSubContexts.map( function( scope ) {
                return scope.uid;
            } );
        }

        changeSummaries.forEach( function( changeSummary ) {
            tileInstance.removeSubtiles( changeSummary );
            tileInstance.setTileHandle( changeSummary, false );
            changeSummary.showIndication = false;
            if ( changeSummary.scopeUids ) {
                tileInstance.setTileDisable( changeSummary, false );
                if ( selectedScopeUids.length > 0 ) {
                    let foundScope = selectedScopeUids.find( function( sUid ) {
                        return changeSummary.scopeUids.indexOf( sUid ) > -1;
                    } );
                    if ( foundScope && foundScope.length > 0 ) {
                        infocusTileCount++;
                        changeSummary.inFocus = true;
                    } else {
                        outfocusTileCount++;
                        changeSummary.inFocus = false;
                        tileInstance.setTileDisable( changeSummary, true );
                    }
                }
            }
        } );
        objToUpdate.infocusTileCount = infocusTileCount;
        objToUpdate.outfocusTileCount = outfocusTileCount;
        objToUpdate.changeSummaries = changeSummaries;

        if ( !mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_FOCUS_MODE ) || !mbmUtils.getContextValue( mbmContext, 'onDemandCompare.selected' ) ) {
            objToUpdate.isLoadingComplete = true;
            mbmUtils.updateValueToContext( cspContext, objToUpdate );
        }else{
            mbmUtils.updateValueToContext( cspContext, objToUpdate );
        }
    }
}

/**
 * Get top line uid of given context key
 * @param {String} contextKey view context key
 * @returns {String} top line id of given context key
 */
function getTopLineUId( mbmContext, contextKey ) {
    const topElement = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_TOP_ELEMENT );
    if ( topElement && topElement[contextKey] ) {
        return topElement[contextKey].uid;
    }
    return null;
}

/**
 * Get pci uid of given context key
 * @param {String} contextKey view context key
 * @returns {String} pci id of given context key
 */
function getPCIUid( mbmContext, contextKey ) {
    const pci = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_PRODUCT_CONTEXT_INFO );
    if ( pci && pci[contextKey] ) {
        return pci[contextKey].uid;
    }
    return null;
}
/**
 *
 * @param {String} itemUid  itemUid
 * @param {String} parentUid parentUid
 * @param {String} occUid occUid
 * @param {int} changeType changeType
 * @return {String} string
 */
function getChangeRecordIdentifier( itemUid, parentUid, occUid, changeType ) {
    return itemUid + '##' + parentUid + '##' + occUid + '##' + changeType;
}

/**
 * This method updates the data on the Focus on scope list and preselected value if any
 * @param {Object} cspContext subCtxChangeDetails
 * @param {Object} subCtxChangeDetails subCtxChangeDetails
 * @param {Object} focusOnScopeList view Model object
 * @param {Object} titleInfo titleInfo
 * @returns {Promise} promise promise
 */
function loadScopeList( cspContext, subCtxChangeDetails, focusOnScopeList, titleInfo ) {
    clearScopeList( focusOnScopeList );
    let deferred = AwPromiseService.instance.defer();
    let scopeUids = Object.keys( subCtxChangeDetails ).filter( ( uid ) => {
        return !uid.includes( mbmConstants.MBM_NO_ASSIGNMENT_SCOPE );
    } );
    if( scopeUids && scopeUids.length === 0 ) {
        focusOnScopeList.propertyRequiredText = titleInfo.noImpactedScope;
        focusOnScopeList.isNoMbomImpactedScope = true;
    }
    if( scopeUids && scopeUids.length > 0 ) {
        focusOnScopeList.propertyRequiredText = titleInfo.impactedScope;
        focusOnScopeList.isNoMbomImpactedScope = false;
        let scopes = mbmAlignmentInitializationService.getScopes( mbmConstants.MBM_SCOPE_INFO, AwStateService.instance.params.cc_uid );
        if( !scopes ) {
            scopes = focusOnScopeList.dbValue.map( ( modelObj )=>modelObj.uid );
        }
        let scopeUidsToLoad = scopeUids;
        if( scopes && scopes.length > 0 ) {
            scopeUidsToLoad = [ ...scopeUidsToLoad, ...scopes ];
        }
        dataMgmtService.loadObjects( scopeUidsToLoad ).then( function() {
            dataMgmtService.getProperties( scopeUidsToLoad, [ 'awb0ArchetypeRevName', 'awb0ArchetypeId' ] ).then( function() {
                let scopeObjects = cdm.getObjects( scopeUids );
                let prevSelectedScopeObjects = cdm.getObjects( scopes ).map( ( obj ) => obj.props.awb0ArchetypeId.dbValues[ 0 ] );
                let listObjects = listBoxService.createListModelObjects( scopeObjects, 'props.awb0ArchetypeRevName' );
                if( prevSelectedScopeObjects && prevSelectedScopeObjects.length > 0 ) {
                    focusOnScopeList.uiValue = '';
                    focusOnScopeList.uiValues = [];
                    focusOnScopeList.dbValue = [];
                    let value = [];
                    listObjects.forEach( ( element ) => {
                        if( prevSelectedScopeObjects.includes( element.propInternalValue.props.awb0ArchetypeId.dbValues[ 0 ] ) ) {
                            if( focusOnScopeList.uiValue === '' ) {
                                focusOnScopeList.uiValue += element.propDisplayValue;
                            } else {
                                focusOnScopeList.uiValue += ', ' + element.propDisplayValue;
                            }
                            focusOnScopeList.dbValue.push( element.propInternalValue );
                            focusOnScopeList.uiValues.push( element.propDisplayValue );
                            focusOnScopeList.displayValues.push( element.propDisplayValue );
                            value.push( element.propInternalValue );
                        }
                    } );
                    focusOnScopeList.value = value;
                }
                const objToUpdate = mbmUtils.getValueToUpdate( listObjects, mbmConstants.MBM_SCOPE_LIST );
                mbmUtils.updateValueToContext( cspContext, objToUpdate );
                deferred.resolve( listObjects );
            } );
        } );
    }
    return deferred.promise;
}

/**
 * This method updates the data on the Focus on scope list and set to empty
 * @param {Object} focusOnScopeList scopeList  object
 */
function clearScopeList( focusOnScopeList ) {
    focusOnScopeList.uiValue = '';
    focusOnScopeList.dbValue = [];
    focusOnScopeList.uiValues = [];
    focusOnScopeList.value = [];
    focusOnScopeList.displayValues = [];
}

/**
 * This method updates the data on the Focus on scope list which are present in selectedScope
 * @param {Object} mbmContext mbmContext
 * @param {Object} cspContext cspContext
 * @param {Object} focusOnScopeList focusOnScopeList
 */
function setSelectedScopeOnScopeList( mbmContext, cspContext, focusOnScopeList ) {
    let selectedScope = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_SELECTED_SCOPE )[mbmConstants.MBOM_CONTEXT];
    let scopeList = mbmUtils.getContextValue( cspContext, mbmConstants.MBM_SCOPE_LIST );
    selectedScope = updateScopeList( selectedScope, scopeList );
    if ( focusOnScopeList.dbValue.length === 0 ) {
        let uiValue = focusOnScopeList.uiValue;
        let dbValue = [ ...focusOnScopeList.dbValue ];
        let uiValues = [ ...focusOnScopeList.uiValues ];
        let value =  [ ...focusOnScopeList.value ];
        selectedScope.forEach( element => {
            if ( uiValue === '' ||  uiValue.length === 0 ) {
                uiValue += element.propDisplayValue;
            } else {
                uiValue += ', ' + element.propDisplayValue;
            }
            dbValue.push(  element.propInternalValue );
            uiValues.push( element.propDisplayValue );
            value.push( element.propInternalValue );
        } );
        focusOnScopeList.uiValue = uiValue;
        focusOnScopeList.dbValue = dbValue;
        focusOnScopeList.displayValues = uiValues;
        focusOnScopeList.uiValues = uiValues;
        focusOnScopeList.value = value;
        return;
    }
    selectedScope.forEach( ( scope ) => {
        let isScopePresentOnList = focusOnScopeList.dbValue.find( scopePresentOnList => {
            return scopePresentOnList.uid === scope.uid;
        } );
        if ( !isScopePresentOnList ) {
            focusOnScopeList.uiValue += ', ' + scope.props.awb0ArchetypeRevName.uiValues[0];
            focusOnScopeList.dbValue.push( scope.propInternalValue );
            focusOnScopeList.uiValues.push( scope.propDisplayValue );
            let value =  focusOnScopeList.value || [];
            value.push( scope.propInternalValue );
            focusOnScopeList.value = value;
        }
    } );
}

/**
 * Returns the part which are in the "focus on scope" List
 * @param {Object} selectedScopes selectedScope
 * @param {Object} scopeList view Model object
 * @returns {Array} parentScope
 */
function updateScopeList( selectedScopes, scopeList ) {
    let presentInScope = [];

    selectedScopes.forEach( ( selectedScope ) => {
        scopeList.forEach( ( scope ) => {
            if ( scope.propInternalValue.uid === selectedScope.uid ) {
                presentInScope.push( scope );
            }
        } );
    } );
    return presentInScope;
}

/**
 * This method resets the isSubcontextDataLoaded flag
 * so that change tile details per scope are loaded again
 * on toggling configuration flags on ebom
 * @param {Object} cspContext cspContext
 */
function resetSubcontextDataLoadedFlagOnConfigurationToggle( cspContext ) {
    mbmUtils.updateValueToContext( cspContext, { isSubContextDataLoaded: false } );
}

/**
 * sets the scopeUids on the selectedScope and on loacal storage.
 * @param {Object} mbmContext mbmContext
 * @param {Array} scopeUids scopeUids
 */
function setScopeUids( mbmContext, scopeUids ) {
    const selectedScope = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_SELECTED_SCOPE );
    selectedScope[mbmConstants.MBOM_CONTEXT] =  cdm.getObjects( scopeUids );
    const objToUpdate = mbmUtils.getValueToUpdate( selectedScope, mbmConstants.MBM_SELECTED_SCOPE );
    mbmUtils.updateValueToContext( mbmContext, objToUpdate );
}

export default {
    loadSubContexChangeDetails,
    updateSubContextChangeDetails,
    updateSelectedSubContext,
    loadScopeList,
    clearScopeList,
    setSelectedScopeOnScopeList,
    reloadSubContexChangeDetails,
    resetSubcontextDataLoadedFlagOnConfigurationToggle,
    setScopeUids
};

