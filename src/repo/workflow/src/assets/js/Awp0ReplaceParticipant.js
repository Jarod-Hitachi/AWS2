// Copyright (c) 2022 Siemens

/**
 * @module js/Awp0ReplaceParticipant
 */
import clientDataModel from 'soa/kernel/clientDataModel';
import _ from 'lodash';
import soaSvc from 'soa/kernel/soaService';
import eventBus from 'js/eventBus';
import messagingSvc from 'js/messagingService';
import _addParticipant from 'js/AddParticipant';

/**
 * Define public API
 */
var exports = {};

/**
 * Get the from participant based on input participant object
 *
 * @param {Object} participantObject - The model object for property needs to be populated
 *
 * @return {Object} From participant object that will be replaced
 */
var getFromAssigneeFromParticipant = function( participantObject ) {
    var assignee = null;
    var fromAssignee = null;
    if( participantObject && participantObject.props.assignee && participantObject.props.assignee.dbValues.length > 0 ) {
        assignee = clientDataModel.getObject( participantObject.props.assignee.dbValues[ 0 ] );
        fromAssignee = {
            type: assignee.type,
            uid: assignee.uid
        };
    }
    return fromAssignee;
};

/**
 * Get the from participant based on input item revision object
 *
 * @param {Object} itemRevObject - The model object for property needs to be populated
 * @param {Object} participantType the participant type
 * @return {Object} From participant object that will be replaced
 */
var getFromAssigneeFromItemRevision = function( itemRevObject, participantType ) {
    var fromAssignee = null;
    var participants = null;

    // Get all the participants from input item revision object
    if( itemRevObject.props.participants && itemRevObject.props.participants.dbValues.length > 0 ) {
        participants = itemRevObject.props.participants.dbValues;
    }

    // Check if participant objects are not null then iterate for each participant type
    // to find out the correct participant that need to be removed
    if( participants ) {
        // Iterate for each object object
        _.forEach( participants, function( participant ) {
            var participantObj = clientDataModel.getObject( participant );

            if( participantObj && participantObj.type === participantType ) {
                fromAssignee = getFromAssigneeFromParticipant( participantObj );
            }
        } );
    }

    return fromAssignee;
};

/**
 * Get the object whose properties needs to be loaded in the system.
 *
 * @param {Object} userPanelData COntext object
 * @return {Object} Assignee that need to be reassigned
 */
export let getObjectsToLoad = function( userPanelData ) {
    var objectsToLoad = [];
    // Check if valid userPanelData is null then no need to proceed further and
    // return the empty object list from here
    if( !userPanelData ) {
        return objectsToLoad;
    }

    // If participant object is selected then add that participant to list.
    if( userPanelData.selParticipantObject ) {
        objectsToLoad.push( userPanelData.selParticipantObject );
    }

    // In case of EPMTask or signoff selection add as well
    if( userPanelData.selectedObject && userPanelData.selectedObject.modelType.typeHierarchyArray.indexOf( 'EPMTask' ) > -1 ||
        userPanelData.selectedObject.modelType.typeHierarchyArray.indexOf( 'Signoff' ) > -1 ) {
        objectsToLoad.push( userPanelData.selectedObject );
    }
    return objectsToLoad;
};

/**
 * Get the from assignee that need to be replaced
 *
 * @param {Object} itemRevObject the selected item revision object
 * @param {Object} participantObject the participant object that need to be replaced
 * @param {Object} participantType the participant type
 * @return {Object} Assignee that need to be reassigned
 */
export let getFromAssignee = function( itemRevObject, participantObject, participantType ) {
    var fromAssignee = null;

    if( participantObject ) {
        var participantObj = clientDataModel.getObject( participantObject.uid );
        fromAssignee = getFromAssigneeFromParticipant( participantObj );
    } else if( itemRevObject ) {
        fromAssignee = getFromAssigneeFromItemRevision( itemRevObject, participantType );
    }

    return fromAssignee;
};
export let getWsoList = function( selectedObject ) {
    var modelObject = null;
    if( selectedObject.props.fnd0StoreParticipantsOnJob && selectedObject.props.fnd0StoreParticipantsOnJob.dbValues[ 0 ] === '0' && selectedObject.props.root_target_attachments ) {
        modelObject = clientDataModel.getObject( selectedObject.props.root_target_attachments.dbValues[ 0 ] );
    } else {
        if( selectedObject.modelType.typeHierarchyArray.indexOf( 'Signoff' ) > -1 ) {
            var performSignoffmodelObject = clientDataModel.getObject( selectedObject.props.fnd0ParentTask.dbValues[ 0 ] );
            modelObject = clientDataModel.getObject( performSignoffmodelObject.props.parent_process.dbValues[ 0 ] );
        } else {
            modelObject = clientDataModel.getObject( selectedObject.props.parent_process.dbValues[ 0 ] );
        }
    }
    if( !modelObject ) {
        return {};
    }
    return {
        uid: modelObject.uid,
        type: modelObject.type
    };
};

export let getTaskParticipantsToremove = function( selectedObjects ) {
    var selectedPartcipants = [];
    // Check if selectedObjects is not null and not empty then we need to iterate
    // for each object and add it to respective list.
    if( selectedObjects && !_.isEmpty( selectedObjects ) ) {
        for( var index = 0; index < selectedObjects.length; ++index ) {
            var selected = {
                uid: selectedObjects[ index ].uid,
                type: selectedObjects[ index ].type
            };
            selectedPartcipants.push( selected );
        }
    }
    return selectedPartcipants;
};

/**
 * Fix for the defect - LCS-942655. Replace participants success events were not triggered causing a refresh issue
 * Used a similar approach to addParticipants for the issue to resolve
 *
 * @param {Object} reassignParticipantInfo - Participant info which needs to be sent as input to SOA
 * @param {Object} addUserPanelState - userPanelState from the panel
 * 
 */
export let replaceParticipantsInternal = function( reassignParticipantInfo, addUserPanelState ) {
    var inputData = {
        reassignParticipantInfo : null
    };
    var fromAssignee = null;
    if( reassignParticipantInfo && addUserPanelState.selectedObject )
    {
        fromAssignee = getFromAssignee( addUserPanelState.selectedObject, addUserPanelState.selParticipantObject, addUserPanelState.participantType );
        reassignParticipantInfo[0].fromAssignee = fromAssignee;
        inputData.reassignParticipantInfo = reassignParticipantInfo;
        
        // SOA call made to add the participant
        soaSvc.postUnchecked( 'Core-2015-10-DataManagement', 'reassignParticipants', inputData).then( function( response ) {

            // Refresh the modified object if selected object is not null.
            if( response && response.ServiceData && response.ServiceData.modelObjects && addUserPanelState && addUserPanelState.selectedObject )
            {
                eventBus.publish( 'cdm.relatedModified', {
                    relatedModified: [ addUserPanelState.selectedObject ],
                    createdObjects : response.ServiceData.modelObjects
                } );

                if( addUserPanelState && addUserPanelState.isParticipantTable )
                {
                    eventBus.publish( 'workflow.resetParticipantTable' );
                }
            }
            // error handling for the SOA response partial errors
            var message = _addParticipant.getErrorMessage( response );
            if( message && message.length > 0 ) {
                messagingSvc.showError( message );
            }
        } );
    }
};



export default exports = {
    getObjectsToLoad,
    getFromAssignee,
    getWsoList,
    getTaskParticipantsToremove,
    replaceParticipantsInternal
};
