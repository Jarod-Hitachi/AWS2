// @<COPYRIGHT>@
// ==================================================
// Copyright 2022.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@
import adapterSvc from 'js/adapterService';
import cdm from 'soa/kernel/clientDataModel';
import occutil from 'js/occmgmtUtils';
import mbmUtils from 'js/mbmUtils';
import { constants as mbmConstants } from 'js/mbmConstants';
import { constants as epSaveConstants } from 'js/epSaveConstants';
import saveInputWriterService from 'js/saveInputWriterService';
import epSaveService from 'js/epSaveService';
import mbmSaveUtils from 'js/mbmSaveUtils';

/**
 * @module js/mbmSaveAsService
 */
/**
 *
 * @param {Array} selectedObjects selectedObjects
 * @returns {Object} adapted object
 */
function getAdaptedObjects( selectedObjects ) {
    return adapterSvc.getAdaptedObjects( selectedObjects ).then( adabtedObjs => {
        return {
            SelectedObjects: adabtedObjs
        };
    } );
}

/**
 * returns the Input object for the addObject2
 * @param {Object} seletedObj selected Object
 *@return {Object} oddObject input object
 */
function getParentElement( selectedObject ) {
    let parentElement = cdm.getObject( selectedObject.props.awb0Parent.dbValues[ 0 ] );
    return {
        addElementInput: {
            parent: parentElement
        },
        parentElement: parentElement
    };
}

/**
 * this method will add new object in the VMO and it will display on UI tree
 * @param {Object} newElements newly added object
 * @param {Object} addObjInput addObjInput
 * @param {String} contextKey contextKey of tree
 * @param {Boolean} reloadContent reloadContent true or false
 *
 *@return {Object} children Occurrences
 */
function updateTree( newElements, addObjInput, occContext, contextKey = 'mbomContext', reloadContent = false ) {
    let objectsToSelect = [];
    let newObject = newElements.selectedNewElementInfo.newElements[ 0 ];
    objectsToSelect.push( newObject );
    let childOccurrences = [];
    let vmc = occContext.vmc;
    let vmoIndex = vmc.findViewModelObjectById( addObjInput.parentElement.uid );
    let vmObject = vmc.getViewModelObject( vmoIndex );
    let childOccurrencesObjs = occutil.getImmediateChildrenOfGivenParentNode( vmObject );
    if( childOccurrencesObjs ) {
        childOccurrencesObjs.forEach( element => {
            childOccurrences.push( getChildOccurrence( element.uid ) );
        } );
    }

    childOccurrences.push( getChildOccurrence( newObject.uid ) );

    let addElementResponse = {
        reloadContent: reloadContent,
        selectedNewElementInfo: {
            newElements: objectsToSelect,
            pagedOccurrencesInfo: {
                childOccurrences: childOccurrences
            }
        },
        newElementInfos: [],
        ServiceData: {
            updated: {}
        }
    };
    return {
        objectsToSelect: objectsToSelect,
        addElementResponse: addElementResponse,
        addElementInput: addObjInput.addElementInput,
        viewToReact: contextKey
    };
}

/**
 * Get children Occurrences
 * @param {String} contextKey context key of the view
 *@return {Object} children Occurrences
 */
function getChildOccurrence( id ) {
    return {
        occurrenceId: id,
        occurrence: cdm.getObject( id )
    };
}
/**
 * calls savedata3 SOA for alignling source and target object.
 * @param {Object} mbmContext   mbmContext
 * @param {Object} sourceObject source Object
 * @param {Object} targetObject target Object
 * @param {String} mode mode of alignment
 *
 */
function alignMFgAssemblies( mbmContext, sourceuid, targetuids, mode ) {
    const saveInputWriter = saveInputWriterService.get();
    let objectsToModifyEntry = {
        AlignIDIC: {
            nameToValuesMap: {
                sourceObjects: sourceuid,
                targetObjects: targetuids,
                AlignIdicMode: [ mode ]
            }
        }
    };

    saveInputWriter.addEntryToSection( epSaveConstants.OBJECTS_TO_MODIFY, objectsToModifyEntry );
    let pci = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_PRODUCT_CONTEXT_INFO );
    let topElement = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_TOP_ELEMENT );
    let ebomPci = pci[ mbmConstants.EBOM_CONTEXT ].uid;
    let mbomPci = pci[ mbmConstants.MBOM_CONTEXT ].uid;
    let ebomScope = topElement[ mbmConstants.EBOM_CONTEXT ].uid;
    let mbomScope = topElement[ mbmConstants.MBOM_CONTEXT ].uid;
    let sessionEntry = mbmSaveUtils.getEntryForSessionSection( [ 'true' ], [ ebomPci ], [ mbomPci ], [ ebomScope ], [ mbomScope ] );
    saveInputWriter.addEntryToSection( epSaveConstants.SESSION, sessionEntry );
    let relatedObjects = [];
    [ ...sourceuid, ...targetuids ].forEach( ( id ) => relatedObjects.push( cdm.getObject( id ) ) );
    saveInputWriter.addRelatedObjects( relatedObjects );
    let saveInput = saveInputWriterService.getSaveInput( saveInputWriter );
    return epSaveService.performSaveChangesCall( saveInput );
}
export default {
    getAdaptedObjects,
    getParentElement,
    updateTree,
    alignMFgAssemblies
};
