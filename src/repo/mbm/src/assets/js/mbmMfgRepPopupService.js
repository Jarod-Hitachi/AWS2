// Copyright (c) 2022 Siemens

/**
 * @module js/mbmMfgRepPopupService
 */

import localeService from 'js/localeService';
import { constants as mbmConstants } from 'js/mbmConstants';
import eventBus from 'js/eventBus';
import popupService from 'js/popupService';
import AwPromiseService from 'js/awPromiseService';
import mbmUtils from 'js/mbmUtils';
import dataManagementService from 'soa/dataManagementService';
let _eventSubDefs = [];
let _popupRef;

/**
 * show Manufacturing Representation Dialog
 * @param {Object} mbmContext mbmContext
 * @param {Object} assignmentInfo assignmentInfo
 * @param {String} taskBarContext taskBarContext
 * @param {String} reference reference
 * @returns {Promise} promise promise
 */
function showMfgRepPopup( mbmContext, assignmentInfo, taskBarContext, reference ) {
    let deferred = AwPromiseService.instance.defer();
    if( _eventSubDefs.length > 0 ) {
        deferred.resolve();
    }
    let subPanelContext = {};
    subPanelContext.mbmContext = mbmContext;
    subPanelContext.assignmentInfo = assignmentInfo;
    subPanelContext.taskBarContext = taskBarContext;
    let declView = 'MbmMfgRepPopup';
    let placement = [ 'bottom' ];
    let options = {
        placement: placement,
        reference: reference,
        clickOutsideToClose: false,
        width: 340,
        customClass: 'aw-mbm-mfgRepPopup'
    };
    let locals = {};
    popupService.show( { declView, locals, options, subPanelContext } ).then( function( popupRef ) {
        _popupRef = popupRef;
    } );
    _eventSubDefs.push( eventBus.subscribe( 'mbm.closeMfeRepPopup', function( eventData ) {
        reset( _eventSubDefs, _popupRef );
        if( eventData && eventData.assignmentInfo && ( eventData.assignmentInfo.assignableMfgRef || eventData.assignmentInfo.sourceObjects ) ) {
            deferred.resolve( eventData.assignmentInfo );
        }else{
            deferred.resolve();
        }
    } ) );

    return deferred.promise;
}
/**
 * unsubsccribe the popup close event and clear popup ref
 * @param {Array} _eventSubDefs array of events susb def
 * @param {Object} _popupRef popup ref
 */
function reset( _eventSubDefs, _popupRef ) {
    if( _eventSubDefs.length > 0 ) {
        for( let listener of _eventSubDefs ) {
            eventBus.unsubscribe( listener );
        }
        _eventSubDefs.length = 0;
    }
    if( _popupRef ) {
        popupService.hide( _popupRef );
        _popupRef = null;
    }
}

/**
 * gets the next selected object and its mfg rep
 * @param {eventData} eventData selection event
 * @param {Object} repInfos repInfos
 * @param {selectedMfgFeatures} selectedMfgFeatures selectedMfgFeatures
 * @param {mbmSelectedOption} mbmSelectedOption mbmSelectedOption
 * @param {selectedObjects} selectedObjects selectedObjects
 * @param {loadedVMObjects} loadedVMObjects selection event
 * @returns {Object} object
 */
function getNextMfgReps( eventData, repInfos, selectedMfgFeatures, mbmSelectedOption, selectedObjects, loadedVMObjects ) {
    repInfos.isAnimationNeeded = true;
    repInfos.selectedMfgFeatures = selectedMfgFeatures || [];
    for( let i = 0; i < repInfos.mfeRepInfo.length; i++ ) {
        if( repInfos.mfeRepInfo[ i ].isCurrentViewToShow ) {
            repInfos.mfeRepInfo[ i ].sourceObject.mfgSelectedOption = mbmSelectedOption;
            repInfos.selectedMfgFeatures.push( repInfos.mfeRepInfo[ i ].sourceObject );
            if( selectedObjects && mbmSelectedOption !== mbmConstants.MBM_EBOM_MBOM_SELECTION_OPTION ) {
                selectedObjects[0].mfgSelectedOption = mbmSelectedOption;
                repInfos.selectedMfgFeatures.push( selectedObjects[ 0 ] );
            } else {
                if( mbmSelectedOption !== mbmConstants.MBM_EBOM_MBOM_SELECTION_OPTION ) {
                    const index = loadedVMObjects.findIndex( item=>item.selected === true );
                    loadedVMObjects[ index ].mfgSelectedOption = mbmSelectedOption;
                    repInfos.selectedMfgFeatures.push( loadedVMObjects[ index ] );
                }
            }
            repInfos.mfeRepInfo[ i ].isCurrentViewToShow = false;
            repInfos.mfeRepInfo[ i + 1 ].isCurrentViewToShow = true;
            repInfos.currentMfeRepInfo = repInfos.mfeRepInfo[ i + 1 ].relatedMfgRep;
            setDialogTitleOnMfeRepInfo( repInfos.mfeRepInfo[ i + 1 ] );
            repInfos.isNextMfgRepPresent = Boolean( repInfos.mfeRepInfo[ i + 2 ] );
            break;
        }
    }

    return repInfos;
}

/**
 * This is the data provider for the list and it updates data when user select any object from the list.
 * @param {Object} repInfos repInfos
 * @param {Object} assignmentInfo assignmentInfo
 * @returns {Object} object
 */
function getCurrentMfeRepInfo( repInfos, assignmentInfo ) {
    if( !repInfos.mfeRepInfo ) {
        repInfos.mfeRepInfo = assignmentInfo.objWithMultipleMfeRepInfo;
        repInfos.mfeRepInfo.forEach( element => {
            if( element.sourceObject.props.awb0IsPacked.dbValue === true ) {
                let count = element.sourceObject.props.awb0PackCount.dbValues[0];
                if( element.relatedMfgRep && element.relatedMfgRep.length > 0 ) {
                    element.relatedMfgRep.forEach( item=>{
                        if( !( item.props.awp0CellProperties.uiValues[0].includes( 'x' ) && item.props.awp0CellProperties.uiValues[0].includes( count ) ) ) {
                            item.props.awp0CellProperties.uiValues[0] += ' x ' + count;
                        }
                    } );
                }
            }
            else
            { 
                element.relatedMfgRep.forEach( item=>{
                    item.props.awp0CellProperties.uiValues[0] = item.props.awp0CellProperties.dbValues[0];
                } );
            }
        } );
        repInfos.currentMfeRepInfo = assignmentInfo.objWithMultipleMfeRepInfo[ 0 ].relatedMfgRep;
        repInfos.mfeRepInfo[ 0 ].isCurrentViewToShow = true;
        setDialogTitleOnMfeRepInfo( repInfos.mfeRepInfo[ 0 ] );
        repInfos.isNextMfgRepPresent = null;
        repInfos.isNextMfgRepPresent = Boolean( repInfos.mfeRepInfo[ 1 ] );
    }
    return repInfos;
}

/**
 * This method sets localized message on the data.
 * @param {Object} mfeRep data
 */
function setDialogTitleOnMfeRepInfo( mfeRep ) {
    localeService.getTextPromise( 'mbmMessages' ).then(
        function( localizedText ) {
            let msg = '';
            if( mfeRep.relatedMfgRep.length > 1 ) {
                msg = msg.concat( localizedText.mbmMfgRepDialogTitle.replace( '{0}', mfeRep.sourceObject.props.object_string.uiValues[ 0 ] ) );
                msg = msg.replace( '{1}', mfeRep.relatedMfgRep.length );
            } else {
                msg = msg.concat( localizedText.mbmSingleMfgRepDialogTitle.replace( '{0}', mfeRep.sourceObject.props.object_string.uiValues[ 0 ] ) );
            }
            mfeRep.mfgDialogTitle = msg;
        } );
}

/**
 * set selection on dialog if there is only one mfg rep.
 * @param {eventData} eventData selection event
 * @param {Object} data data
 */
function checkMfgRepAndSetSelection( eventData, data ) {
    if( eventData.viewModelObjects && eventData.viewModelObjects.length === 1 ) {
        data.dataProviders.mfeRepProvider.selectAll();
    }
}

/**
 * Assigned selected mfg rep in selected mbom assembly
 * @param {Object} mfeRepInfo mfeRepInfo
 * @param {Array} selectedMfgFeatures selectedMfgFeatures
 * @param {Object} selectedObjects selectedObjects
 * @param {Array} loadedVMObjects loadedVMObjects
 * @param {String} selectedOption selectedOption
 * @param {Array} mfgRepMbomWithOptionValues mfgRepMbomWithOptionValues
 * @param {Object} assignmentInfo assignmentInfo
 * @returns {Promise} promise promise
 */
function getSelectedMfgRep( mfeRepInfo, selectedMfgFeatures, selectedObjects, loadedVMObjects, selectedOption, mfgRepMbomWithOptionValues, assignmentInfo ) {
    selectedMfgFeatures = selectedMfgFeatures || [];
    mfeRepInfo[ mfeRepInfo.length - 1 ].sourceObject.mfgSelectedOption = selectedOption;
    selectedMfgFeatures.push( mfeRepInfo[ mfeRepInfo.length - 1 ].sourceObject );
    if( selectedObjects && selectedOption !== mbmConstants.MBM_EBOM_MBOM_SELECTION_OPTION ) {
        selectedObjects[0].mfgSelectedOption = selectedOption;
        selectedMfgFeatures.push( selectedObjects[ 0 ] );
    } else {
        if( loadedVMObjects && loadedVMObjects.length > 0 && selectedOption !== mbmConstants.MBM_EBOM_MBOM_SELECTION_OPTION ) {
            const index = loadedVMObjects.findIndex( item=>item.selected === true );
            loadedVMObjects[ index ].mfgSelectedOption = selectedOption;
            selectedMfgFeatures.push( loadedVMObjects[ index ] );
        }
    }
    if( mfgRepMbomWithOptionValues === 'mbmMfgRepMbomWithOption' ) {
        if( !assignmentInfo.assignableMfgRef ) {
            assignmentInfo.assignableMfgRef = selectedMfgFeatures;
        }else {
            assignmentInfo.assignableMfgRef = [ ...assignmentInfo.assignableMfgRef, ...selectedMfgFeatures ];
        }
    }
    return assignmentInfo;
}

/**
 * Assigned selected mfg rep in selected mbom assembly
 * @param {Object} assignmentInfo assignmentInfo
 * @param {Array} selectedMfgFeatures selectedMfgFeatures
 * @return {assignmentInfo} assignmentInfo
 */
function getPrevSelectedMfgRep( assignmentInfo, selectedMfgFeatures ) {
    if( selectedMfgFeatures ) {
        if( !assignmentInfo.assignableMfgRef ) {
            assignmentInfo.assignableMfgRef = selectedMfgFeatures;
        }else {
            assignmentInfo.assignableMfgRef = [ ...assignmentInfo.assignableMfgRef, ...selectedMfgFeatures ];
        }
    }
    return assignmentInfo;
}
export default {
    getCurrentMfeRepInfo,
    getNextMfgReps,
    checkMfgRepAndSetSelection,
    getSelectedMfgRep,
    getPrevSelectedMfgRep,
    showMfgRepPopup,
    reset
};
