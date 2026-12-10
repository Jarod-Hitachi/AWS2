// @<COPYRIGHT>@
// ==================================================
// Copyright 2020.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/* global
 define
 */

/**
 * @module js/mbmSaveUtils
 */

/**
 * Get entry for add
 * @param {Array} targetObjectIds array of target Object uids
 * @param {Array} sourceObjectsIds array of source Object uids
 * @param {Array} sortPropertyName array sort property names
 * @param {Array} sortOrder array of sort Order
 * @return {Object} entry object
 */
function getEntryForAdd( targetObjectIds, sourceObjectsIds, sortPropertyName, sortOrder, actionType, mfgReps, packedPartsSelectedInGraphics ) {
    let entryForAdd = {
        Object: {
            nameToValuesMap: {
                id: targetObjectIds
            }
        },
        AssignedElements: {
            nameToValuesMap: {
                [`${actionType}`]: sourceObjectsIds,
                SortPropertyName: sortPropertyName,
                SortOrder: sortOrder,
                SelectedPackedMasterElementsInGraphics:packedPartsSelectedInGraphics ? packedPartsSelectedInGraphics : [ '' ]
            }
        }
    };
    if ( mfgReps ) {
        entryForAdd.AssignedElements.nameToValuesMap.AddMfgReps = getObjectUids( mfgReps );
    }
    return entryForAdd;
}

/**
 * Get entry for occurrence effectivity
 * @param {Object} occurrenceEffectivityObj object of sort Order
 * @return {Object} entry object for occurrence effectivity
 */
function getEntryForOccEffectivity( occurrenceEffectivityObj ) {
    let entryForOccEff = {
        Object: {
            nameToValuesMap: {
                id: occurrenceEffectivityObj.objectUID
            }
        },
        OccurrenceEffectivity: {
            nameToValuesMap: {
                action: occurrenceEffectivityObj.actionType,
                endItem: occurrenceEffectivityObj.endItem,
                id: occurrenceEffectivityObj.unitObjectID,
                unit: occurrenceEffectivityObj.unit
            }
        }
    };
    if ( occurrenceEffectivityObj && occurrenceEffectivityObj.alignIDIC ) {
        entryForOccEff.AlignIDIC = {
            nameToValuesMap: {
                sourceObjects: occurrenceEffectivityObj.alignIDIC.sourceObjects,
                targetObjects: occurrenceEffectivityObj.alignIDIC.targetObjects
            }
        };
    }
    return entryForOccEff;
}
/**
 * Get array of uid
 * @param {Array} mfgReps array of manufacturing representations
 * @return {Array} Array of manufacturing representations
 */
function getObjectUids( mfgReps ) {
    return mfgReps.map( ( obj ) => obj.uid );
}

/**
 * Get entry for remove
 * @param {Array} removedElementsIds array of removed Object uids
 * @return {Object} entry object
 */
function getEntryForRemove( removedElementsIds, packedPartsSelectedInGraphics = [] ) {
    return {
        AssignedElements: {
            nameToValuesMap: {
                Remove: removedElementsIds,
                SelectedPackedMasterElementsInGraphics:packedPartsSelectedInGraphics
            }
        }
    };
}

/**
 * Get children uids
 * @param {response} response SOA response
 * @return {Array} children uids
 */
function getChildren( response ) {
    let childOccurrencesUids = [];
    if ( response && response.saveEvents ) {
        response.saveEvents.forEach( event => {
            if ( event.eventType === 'addedToRelation' ) {
                childOccurrencesUids = event.eventData;
            }
        } );
    }
    return childOccurrencesUids;
}

/**
 * Get newly created elements uids
 * @param {response} response SOA response
 * @return {Array} new elements uids
 */
function getNewElements( response ) {
    let newElements = [];
    if ( response && response.saveEvents ) {
        response.saveEvents.forEach( event => {
            if ( event.eventType === 'create' ) {
                if ( event.eventObjectUid !== '' && event.eventObjectUid !== null ) {
                    newElements.push( event.eventObjectUid );
                }
            }
        } );
    }
    return newElements;
}

/**
 * Get removed elements uids
 * @param {response} response SOA response
 * @return {Array} removed elements uids
 */
function getRemovedElements( response ) {
    let removedElements = [];
    if ( response && response.saveEvents ) {
        response.saveEvents.forEach( event => {
            if ( event.eventType === 'delete' ) {
                removedElements.push( event.eventObjectUid );
            }
        } );
    }
    return removedElements;
}

/**
 * Get object for source and target
 * @param {String} id object uids
 * @param {String} status indication status
 * @param {Array} equiLines equivalent lines
 * @return {Object} object
 */
function getObject( id, status, equiLines ) {
    return {
        id: id,
        status: parseInt( status ),
        equiLines: equiLines
    };
}

/**
 * Get equivalent lines uids
 * @param {Array} eventData event data
 * @return {Array} equivalent lines uids
 */
function getEquivalentLine( eventData ) {
    let equiLines = [];
    for ( let i = 1; i <= eventData.length - 1; i++ ) {
        equiLines.push( eventData[i] );
    }
    return equiLines;
}

/**
 * Get source data
 * @param {response} response SOA response
 * @return {Array} source data
 */
function getSource( response ) {
    return getProcessedDataFor( response, 'sourceAssignmentMismatch' );
}

/**
 * process response and returns processed object
 * @return {Object} processed object
 */
function getProcessedDataFor( response, eventType ) {
    let processedObject = [];
    if ( response && response.saveEvents ) {
        response.saveEvents.forEach( event => {
            if ( event.eventType === eventType ) {
                processedObject.push( getObject( event.eventObjectUid, event.eventData[0], getEquivalentLine( event.eventData ) ) );
            }
        } );
    }
    return processedObject;
}

/**
 * Get target data
 * @param {response} response SOA response
 * @return {Array} target data
 */
function getTarget( response ) {
    return getProcessedDataFor( response, 'targetAssignmentMismatch' );
}

/**
 * Get newly created object's parent and parents child occurences info.
 * @param {response} response SOA response
 * @return {Array} return array of object with newelemet its new parent and parents child occurences
 */
function getNewElementsParentChildInfo( response ) {
    let newElement = getNewElements( response );
    let newElementsParentChildInfo = [];
    if ( response && response.saveEvents && response.saveEvents.length > 0 ) {
        response.saveEvents.forEach( event => {
            if ( event.eventType === 'addedToRelation' ) {
                newElement.forEach( ( uid, i ) => {
                    if ( event.eventData.indexOf( uid ) > -1 ) {
                        let objInfo = {};
                        objInfo.newElement = newElement[i];
                        objInfo.parent = event.eventObjectUid;
                        objInfo.childOccurrencesUids = event.eventData;
                        newElementsParentChildInfo.push( objInfo );
                    }
                } );
            }
        } );
    }
    return newElementsParentChildInfo;
}

/**
 * Get entry for Session
 * @param {Array} performCheck array of perform checks
 * @param {Array} sourcePci array of source pci uids
 * @param {Array} targetPci array of target pci uids
 * @param {Array} sourceScope array of source topline uids
 * @param {Array} targetScope array of target topline uids
 * @return {Object} entry object
 */
function getEntryForSessionSection( performCheck, sourcePci, targetPci, sourceScope, targetScope ) {
    return {
        PerformCheck: {
            nameToValuesMap: {
                value: performCheck
            }
        },
        ebomPCI: {
            nameToValuesMap: {
                uid: sourcePci
            }
        },
        mbomPCI: {
            nameToValuesMap: {
                uid: targetPci
            }
        },
        EBOMScope: {
            nameToValuesMap: {
                uid: sourceScope
            }
        },
        MBOMScope: {
            nameToValuesMap: {
                uid: targetScope
            }
        }
    };
}

/**
 * Get entry for Update
 * @param {Array} sourceObjectsIds  selected line Object uid
 */
function getEntryForUpdate( sourceObjectIds ) {
    return {
        Object: {
            nameToValuesMap: {
                id: sourceObjectIds
            }
        },
        DefineMbomAssignmentDomain: {
            nameToValuesMap: {
                Update: sourceObjectIds
            }
        }
    };
}

/**
 * Get entry for Objects to load
 * @param {Array} loadType array of load type objects
 * @param {Array} objectUid array of instance uids
 * @return {Object} entry object
 */
function getEntryForObjectsToLoadSection( loadType, objectUid ) {
    return {
        typeToLoad: {
            nameToValuesMap: {
                loadType: loadType
            }
        },
        sourceObject: {
            nameToValuesMap: {
                objectUid: objectUid
            }
        }
    };
}


/**
 * Get entry for  scope
 * @param {Array} targetObjectIds array of mbom element
 * @param {Array} sourceObjectIds array of ebom uid
 * @param {String} param will be Add or Remove
 * @return {Object} entry object
 */

function getEntryForScope( targetObjectIds, sourceObjectIds, param ) {
    let scopeEntry = {
        Object: {
            nameToValuesMap: {
                id: targetObjectIds
            }
        },
        DefineMbomAssignmentDomain: {
            nameToValuesMap: {
            }
        }
    };
    scopeEntry.DefineMbomAssignmentDomain.nameToValuesMap[param] = sourceObjectIds;
    return scopeEntry;
}


/**
 * Get entry for  scope
 * @param {Array} sourceObjectIds array of ebom uid
 * @param {String} param will be Add or Remove
 * @return {Object} entry object
 */

function getEntryForPlantIncorp(  sourceObjectIds, param ) {
    let scopeEntry = {
        DefinePlantIncorp: {
            nameToValuesMap: {
            }
        }
    };
    scopeEntry.DefinePlantIncorp.nameToValuesMap[param] = sourceObjectIds;
    return scopeEntry;
}

/**
 * Add's the MBMPerformCompare input to the session object
 * @param {Object} sessionEntry session Object
 * @param {Boolean} value value true or false
 *
 * @return {Object} session Object
 */
function addPerformCompareEntryToSession( sessionEntry, value ) {
    return sessionEntry.MBMPerformCompare = {
        nameToValuesMap: {
            value: [ value ]
        }
    };
}

export default {
    getEntryForAdd,
    getEntryForRemove,
    getRemovedElements,
    getEntryForSessionSection,
    getNewElements,
    getObject,
    getEquivalentLine,
    getChildren,
    getSource,
    getTarget,
    getNewElementsParentChildInfo,
    getEntryForScope,
    getEntryForPlantIncorp,
    getEntryForObjectsToLoadSection,
    getEntryForOccEffectivity,
    addPerformCompareEntryToSession,
    getEntryForUpdate
};
