// Copyright (c) 2022 Siemens

/**
 * Note: This module does not return an API object. The API is only available when the service defined this module is
 * injected by AngularJS.
 *
 * @module js/Cm1RevertMergeUtils
 */
import appCtxService from 'js/appCtxService';
import dmSvc from 'soa/dataManagementService';
import localeSvc from 'js/localeService';
import AwPromiseService from 'js/awPromiseService';
import cdm from 'soa/kernel/clientDataModel';
import viewModelObjectService from 'js/viewModelObjectService';
import _ from 'lodash';
import eventBus from 'js/eventBus';
import propPolicySvc from 'soa/kernel/propertyPolicyService';
import soaSvc from 'soa/kernel/soaService';

var exports = {};
let _contentUnloadedListener = null;

export let getInputForRevert = function(  ) {
    let inputs = [];
    let selectedVmo =  appCtxService.ctx.selected;

    // If selection is from ACE
    if( selectedVmo.modelType.typeHierarchyArray.indexOf( 'Awb0Element' ) > -1 ) {
        for( var selCount = 0; selCount < appCtxService.ctx.mselected.length; selCount++ ) {
            let input = {
                selectedBOMLine: appCtxService.ctx.mselected[ selCount ],
                selectedObject:  'AAAAAAAAAAAAAA',
                propertiesToRevert: [],
                secondarySelections : [],
                revertChildren : false
            };
            inputs.push( input );
        }
    } else {   // If selection is from secondary work area like object-set table
        var parentSelectionUid = {};
        var parentSelection  = appCtxService.ctx.pselected;
        if( parentSelection.modelType.typeHierarchyArray.indexOf( 'Awb0Element' ) > -1 ) {

            // Get Underlying Object
            parentSelection = viewModelObjectService.createViewModelObject( parentSelection.props.awb0UnderlyingObject.dbValues[0] );
            parentSelectionUid = parentSelection;
        } else {
            parentSelectionUid = parentSelection;
        }

        let secSelections = [];
        let relationName = '';
        if( appCtxService.ctx.relationContext && appCtxService.ctx.relationContext.relationInfo && appCtxService.ctx.relationContext.relationInfo.length > 0 ) {
            relationName = appCtxService.ctx.relationContext.relationInfo[0].relationType;
            for( var selCount = 0; selCount < appCtxService.ctx.relationContext.relationInfo.length; selCount++ ) {
                if( parentSelectionUid.uid === appCtxService.ctx.relationContext.relationInfo[ selCount ].secondaryObject.uid ) { //handle S2P
                    secSelections.push( appCtxService.ctx.relationContext.relationInfo[ selCount ].primaryObject );
                } else{
                    secSelections.push( appCtxService.ctx.relationContext.relationInfo[ selCount ].secondaryObject );
                }
            }
        }

        var input  = {
            selectedBOMLine: 'AAAAAAAAAAAAAA',
            selectedObject:  parentSelectionUid,
            propertiesToRevert: [ relationName ],
            secondarySelections : secSelections,
            revertChildren : false
        };

        inputs.push( input );
    }

    return inputs;
};

export let createWarningParameterForRevert = function( ) {
    let selectedObjects = [];
    let selectedVmo =  appCtxService.ctx.selected;
    if( selectedVmo.modelType.typeHierarchyArray.indexOf( 'Awb0Element' ) > -1 ) {
        for( var selCount = 0; selCount < appCtxService.ctx.mselected.length; selCount++ ) {
            selectedObjects.push( appCtxService.ctx.mselected[ selCount ] );
        }
    } else {
        selectedObjects.push( appCtxService.ctx.pselected );
    }

    var resource = 'ChangeMessages';
    var localTextBundle = localeSvc.getLoadedText( resource );

    var hasAdd = false;
    var hasRemove = false;
    var hasUpdate = false;
    var hasAttachement = false;
    var hasRevise = false;
    let warningText = '';
    if( selectedObjects && selectedObjects.length > 0 ) {
        for( var s = 0; s < selectedObjects.length; s++ ) {
            if( selectedVmo.modelType.typeHierarchyArray.indexOf( 'Awb0Element' ) > -1 ) {
                //In cases where we change the revision rule e.g. Any No working, we do not get the name of the object in the awb0UnderlyingObject. 
                //In that case we'll rely on objet_string property
                var awb0UnderlyingObjectProp = selectedObjects[ s ].props.awb0UnderlyingObject;
                let objectDisplayName = awb0UnderlyingObjectProp.dbValues[0] !== null ? awb0UnderlyingObjectProp.uiValues[ 0 ] : selectedObjects[ s ].props.object_string.uiValues[ 0 ];
                warningText = localTextBundle.Cm1RevertChangesMessage.replace( '{0}', objectDisplayName );
                let isReplaced = false;
                let isRevise = false;
                let updatedPropNames = selectedObjects[ s ].props.awb0MarkupPropertyNames.dbValues;
                if( updatedPropNames && updatedPropNames.length > 0 ) {
                    for( var p = 0; p < updatedPropNames.length; p++ ) {
                        if( updatedPropNames[ p ] === 'awb0ArchetypeId' ) {
                            isReplaced = true;
                            break;
                        }
                    }
                    if( !isReplaced ) {
                        for( var p = 0; p < updatedPropNames.length; p++ ) {
                            if( updatedPropNames[ p ] === 'awb0ArchetypeRevId' ) {
                                isRevise = true;
                                break;
                            }
                        }
                    }
                }
                let markupType = selectedObjects[ s ].props.awb0MarkupType.dbValues[ 0 ];
                if( markupType === '128' ) { // Added line
                    hasAdd = true;
                }
                if( markupType === '144' ) { // Added with absolute occ property change line
                    hasAdd = true;
                }
                if( markupType === '2' ) { // Removed line
                    hasRemove = true;
                }
                if( markupType === '16' ) { // Property Change
                    hasUpdate = true;
                }
                if( isRevise ) {
                    hasRevise = true;
                }
            } else {
                warningText = localTextBundle.Cm1RevertAttachmentChangesMessage.replace( '{0}', selectedObjects[ s ].props.object_string.uiValues[ 0 ] );
                hasAttachement = true;
            }
        }
    }

    return {
        revertErrorText : warningText,
        hasAddRevertOperation : hasAdd,
        hasRemoveRevertOperation : hasRemove,
        hasUpdateRevertOperation : hasUpdate,
        hasAttachementRevertOperation : hasAttachement,
        hasReviseOperation : hasRevise
    };
};

/**
 * This function is to get input for merge operation
 *
 * * @returns input required for merge soa
 */
export let getInputForMerge = function( mergeCandidates ) {
    let selectedSourceLines = [];
    let props = [];

    let mergeAction = '';
    if( mergeCandidates !== undefined ) {
        //This is required when Merge All button is clicked
        if( mergeCandidates.length > 0 ) {
            for( var count = 0; count < mergeCandidates.length; count++ ) {
                let mergeCandidate = mergeCandidates[count];
                if( mergeCandidate.isAlreadyMerged === false ) {
                    selectedSourceLines.push( mergeCandidate.objectToBeMerged );
                }
            }
        } else {
            //This is required when only Merge button is clicked
            //Get the selected source lines
            let sourceLineUid = mergeCandidates.mergeCandidateItem.objectToBeMerged;
            mergeAction = mergeCandidates.mergeCandidateItem.mergeAction.internalName;
            selectedSourceLines.push( sourceLineUid );
            props.push( mergeAction );
            let sourceLine = appCtxService.ctx.state.params.srcPartUsgRevUID;
            if( !_.isUndefined( sourceLine )  && sourceLine !== null ) {
                props.push( sourceLine );
            }
        }
    } else {
        //This is required when Merge is command is clicked from split view
        //Get the selected source lines
        for( var selCount = 0; selCount < appCtxService.ctx.mselected.length; selCount++ ) {
            let sourceLineUid = appCtxService.ctx.mselected[ selCount ];
            selectedSourceLines.push( sourceLineUid );
        }
    }

    let targetLine = cdm.getObject( appCtxService.ctx.state.params.targetPartUsgRevUID );

    //Populate input for SOA
    return {
        sourceLines: selectedSourceLines,
        targetLine: targetLine ? targetLine : appCtxService.ctx.occmgmtContext2.modelObject,
        propertiesToMerge: props,
        mergeChildren : false
    };
};

/**
 * Load Merge data before page launch
 *
 * @returns {Promise} Promise after data load is done
 */
export let loadMergeData = function( params ) {
    let defer = AwPromiseService.instance.defer();

    appCtxService.ctx.taskUI = {};

    localeSvc.getLocalizedText( 'ChangeMessages', 'Cm1MergeViewTitle' ).then( function( result ) {
        appCtxService.ctx.taskUI.moduleTitle = result;
    } );

    localeSvc.getLocalizedText( 'ChangeMessages', 'Cm1MergeViewTitle' ).then( function( result ) {
        appCtxService.ctx.taskUI.taskTitle = result;
    } );

    appCtxService.updatePartialCtx( 'splitView.mode', true );
    appCtxService.updatePartialCtx( 'splitView.viewKeys', [ 'occmgmtContext', 'occmgmtContext2' ] );

    appCtxService.ctx.skipAutoBookmark = true;
    appCtxService.ctx.hideRightWall = true;
    _registerListeners();
};

/**
 * Unregister listeners
 */
let _unRegisterListeners = function() {
    if( _contentUnloadedListener ) {
        eventBus.unsubscribe( _contentUnloadedListener );
        _contentUnloadedListener = null;
    }
};


/**
 * Register listeners
 */
let _registerListeners = function() {
    // Register Page Unload listener
    if( !_contentUnloadedListener ) {
        _contentUnloadedListener = eventBus.subscribe( 'Cm1MergeChanges.contentUnloaded', _cleanupMergeChangesariableFromCtx, 'Cm1RevertMergeUtils' );
    }
};

/**
 * This function is used to load 'part usage revision' objects for Usage BOM merge and 'item revision' for Assembly BOM merge.
 */
export let loadObjects = async function() {
    const sourceUid = appCtxService.ctx.state.params.srcPartUsgRevUID ? appCtxService.ctx.state.params.srcPartUsgRevUID : appCtxService.ctx.state.params.uid;
    const targetUid = appCtxService.ctx.state.params.targetPartUsgRevUID ? appCtxService.ctx.state.params.targetPartUsgRevUID : appCtxService.ctx.state.params.uid2;
    
    if ( !_.isUndefined( sourceUid ) && !_.isUndefined( targetUid ) ) {
        await dmSvc.loadObjects( [ sourceUid, targetUid ] );
    }
};

/**
 * Register properties and call merge candidates soa
 */
export let callGetMergeCandidatesSoa = function( data ) {
    var policy = {
        types: [ {
            name: 'BOMLine',
            properties: [
                {
                    name: 'bl_revision'
                },
                {
                    name: 'bl_rev_item_id'
                },
                {
                    name: 'bl_rev_item_revision_id'
                }
            ]
        } ]
    };

    //Register Policy
    var policyId = propPolicySvc.register( policy );
    var sourceUid = appCtxService.ctx.state.params.srcPartUsgRevUID ? appCtxService.ctx.state.params.srcPartUsgRevUID : appCtxService.ctx.state.params.uid;
    var targetUid = appCtxService.ctx.state.params.targetPartUsgRevUID ? appCtxService.ctx.state.params.targetPartUsgRevUID : appCtxService.ctx.state.params.uid2;
    //Soa input
    var soaInput = {
        sourceObject: {
            uid:sourceUid,
            type: cdm.getObject( sourceUid ).type
        },
        targetObject: {
            uid:targetUid,
            type: cdm.getObject( targetUid ).type
        }
    };
    // Call SOA to get merge candidates
    return soaSvc.post( 'Internal-CmAws-2022-12-Changes', 'getMergeCandidates', soaInput ).then(
        function( response ) {
            //UnRegister Policy
            if( policyId ) {
                propPolicySvc.unregister( policyId );
            }
            var mergeCandidates = response.mergeCandidates;
            return updateMergeCandidateProvider( mergeCandidates, data );
        } );
};

/**
 * Update merge candidate provider when split view is launched
 *
 */
export let updateMergeCandidateProvider = function( mergeCandidates, data ) {
    let showMergeAllButton = false;
    if( mergeCandidates.length > 0 ) {
        if( data.dataProviders && data.dataProviders.mergeCandidatesDataProvider ) {
            var candidates = [];
            for( var count = 0; count < mergeCandidates.length; count++ ) {
                var mergeCandidate = mergeCandidates[count];
                var mergeObject = mergeCandidate.objectToBeMerged;
                var id = mergeObject.props.bl_rev_item_id.uiValues[0];
                var revisionId = mergeObject.props.bl_rev_item_revision_id.uiValues[0];
                var objectToBeMergedVmo = viewModelObjectService.createViewModelObject( mergeCandidate.objectToBeMerged.uid );
                objectToBeMergedVmo.cellHeader2 = id;
                objectToBeMergedVmo.cellProperties = {
                    Revision : {
                        key : 'Revision',
                        value : revisionId
                    }
                };

                const isMergeConflict = mergeCandidate.mergeRelatedData.isMergeConflict && mergeCandidate.mergeRelatedData.isMergeConflict[0] === "true" ? true : false;

                var canditate = {
                    isAlreadyMerged : mergeCandidate.isAlreadyMerged,
                    isMergeConflict : isMergeConflict,
                    objectToBeMerged : objectToBeMergedVmo,
                    mergeAction : {
                        internalName : mergeCandidate.mergeRelatedData.mergeAction[0],
                        displayName : mergeCandidate.mergeRelatedData.mergeAction[1]
                    }
                };
                //Enable MergeAll button if "isAlreadyMerged" property is enabled for any mergeCandidate.
                showMergeAllButton = !showMergeAllButton ? !canditate.isAlreadyMerged : showMergeAllButton;
                candidates.push( canditate );
            }
            data.dataProviders.mergeCandidatesDataProvider.update( candidates,
                candidates.length );
        }
    }
    return {
        showMergeAllButton: showMergeAllButton
    };
};


/**
 * Clean up ACE context
 */
let _cleanupMergeChangesariableFromCtx = function() {
    appCtxService.unRegisterCtx( 'modelObjectsToOpen' );
    let mergeViewKeys = appCtxService.getCtx( 'splitView.viewKeys' );
    _.forEach( mergeViewKeys, function( mergeViewKey ) {
        appCtxService.unRegisterCtx( mergeViewKey );
    } );
    appCtxService.unRegisterCtx( 'splitView' );
    appCtxService.unRegisterCtx( 'taskUI' );
    appCtxService.unRegisterCtx( 'mergeChangesCtx' );
    appCtxService.unRegisterCtx( 'aceActiveContext' );
    appCtxService.updateCtx( 'hideRightWall', undefined );
    _unRegisterListeners();
};

/**
 * Unregister Ctx after merge location closed/Unmount
 */
let destroyCtxForMergeLocation = function() {
    appCtxService.unRegisterCtx( 'taskbarfullscreen' );
};

/**
 * Revert redline utility functions
 * @param {appCtxService} appCtxService - Service to use
 * @param {localeSvc} occmgmtUtils - Service to use
 */

export default exports = {
    loadObjects,
    createWarningParameterForRevert,
    getInputForRevert,
    getInputForMerge,
    loadMergeData,
    callGetMergeCandidatesSoa,
    updateMergeCandidateProvider,
    destroyCtxForMergeLocation
};
