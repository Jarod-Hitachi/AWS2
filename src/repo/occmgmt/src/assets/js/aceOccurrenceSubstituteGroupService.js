// Copyright (c) 2024 Siemens

/**
 * @module js/aceOccurrenceSubstituteGroupService
 *
 */

import aceBackingObjectProviderService from 'js/aceBackingObjectProviderService';
import addObjectUtils from 'js/addObjectUtils';
import awPromiseService from 'js/awPromiseService';
import cdm from 'soa/kernel/clientDataModel';
import cmm from 'soa/kernel/clientMetaModel';
import awTableTreeSvc from 'js/splmTablePublishedTreeService';
import aceSubstituteGroupService from 'js/aceSubstituteGroupService';
import iconSvc from 'js/iconService';
import soaSvc from 'soa/kernel/soaService';
import _ from 'lodash';
import _uwPropSrv from 'js/uwPropertyService';

let exports = {};

const Folder = 'Folder';
const clientScopeURI= 'awb0OccSubstituteGroup';
const OccurrenceSubstituteGroup = 'Fnd0OccSubstGroup';
const Sets = 'Substitute Set ID: ';

let IModelObject = function( uid, type ) {
    this.uid = uid;
    this.type = type;
};

/**
 * @internal
 *  It returns the string (comma seperated values) with existing set Ids for SOA usecase - performSearchViewModel5 (usecase :GenerateSetID)
 *  e.g  existingSetIds :{1,2}
 * @param {Object} substituteSetsInfo  Information of all existing sets
 * @returns {String} returns existingSetIds
 */
export let getExistingSetsAsInput = function( substituteSetsInfo ) {
    let existingSetIds = '';

    if ( substituteSetsInfo.setInfoSectionObject ) {
        _.forEach( substituteSetsInfo.setInfoSectionObject, function( setInfoSectionObject ) {
            existingSetIds = existingSetIds.concat( ',', setInfoSectionObject.generatedSetId );
        } );
    }
    //remove first leading comma
    var expression = /^,+/;

    existingSetIds = existingSetIds.replace( expression, '' );
    return existingSetIds;
};

/**
 * @internal
 * It populates setInfoSectionObject objects with modelObjects and Set Id
 *  *
 * @param {Object} substituteSetsInfo  Information of a set
 * @param {String} nextSetId Generated set id from soa
 * @returns {Object} returns updated substituteSetsInfo
 */
export let getSubstituteSetInfo = function( substituteSetsInfo, nextSetId ) {
    if( substituteSetsInfo.setInfoSectionObject ) {
        substituteSetsInfo.setInfoSectionObject.push( {
            generatedSetId : nextSetId,
            modelObjects : []
        } );
        return substituteSetsInfo;
    }

    let setInfoSectionObject = [];
    setInfoSectionObject.push( {
        generatedSetId : nextSetId,
        modelObjects : []
    } );
    substituteSetsInfo.setInfoSectionObject = setInfoSectionObject;
    return substituteSetsInfo;
};

/**
 * @internal
 * This updates the generated set value of particular set, so coming back from add panel we can update modelObjects for that set
 * And also updates set value on state when we user manually change set value
 *
 * @param {Object} substituteSetSectionInfo particular set section info
 * @param {Object} addPanelState panel State
 * @param {String} substituteSetId field of panel
 */
export let updateGeneratedsetIdOnState = function( substituteSetSectionInfo, addPanelState, substituteSetId ) {
    if( substituteSetSectionInfo.generatedSetId !== substituteSetId ) {
        substituteSetSectionInfo.generatedSetId = substituteSetId;
    }
    let localContext = { ...addPanelState.value };
    localContext.generatedSetId = substituteSetSectionInfo.generatedSetId;
    addPanelState.update && addPanelState.update( localContext );
};

/**
 * @internal
 * This fundtion updates list providers with modelObjects, to list out bomlines for sets
 *
 * @param {Object} substituteSetSectionInfo particular set section info
 * @param {Object} addPanelState panel State
 * @param {Object} substituteSetsInfo all sets Info state
 * @param {Object}  dataProvider List provider
 */
export let updateListWithBomline = function( substituteSetSectionInfo, addPanelState, substituteSetsInfo, dataProvider ) {
    let localContext = { ... substituteSetsInfo.value };
    if ( substituteSetsInfo.setInfoSectionObject && substituteSetsInfo.setInfoSectionObject.length > 0 ) {
        const setInfoSectionObject = _.find( localContext.setInfoSectionObject, function( section ) {
            return section.generatedSetId === addPanelState.generatedSetId;
        } );

        if( setInfoSectionObject ) {
            let modelObjects = setInfoSectionObject.modelObjects;
            _.forEach( addPanelState.sourceObjects, function( object ) {
                modelObjects.push( object );
            } );
            setInfoSectionObject.modelObjects = _.uniq(  setInfoSectionObject.modelObjects );
            substituteSetsInfo.update && substituteSetsInfo.update( localContext );
        }
        dataProvider.update( substituteSetSectionInfo.modelObjects, substituteSetSectionInfo.modelObjects.length );
    }
};

/**
 * @internal
 * This function updates the addPanelState with selectedObjects(after coming from add panel) and also returns that object
 * This function calling from two diffrent json file.
 *  1. When it is on subtitutes tab we update directly
 *  2. Listening addElement event it calls from parent class where we access addPanelState from data
 *
 * @param {Object} substituteSetSectionInfo particular set section info
 * @param {Object} addPanelState panel State
 * @param {Object} data all sets Info state
 * @returns {object} returns selectedObjects
 */
export let updateSelectedObjectsOnState = function( selectedObjects, addPanelState, data  ) {
    if( data.addPanelState ) {
        let newAddPanelState = data.addPanelState;
        let selectedObjectsVmo = [];
        _.forEach( selectedObjects, function( object ) {
            selectedObjectsVmo.push( cdm.getObject( object.uid ));
        } );
        newAddPanelState.sourceObjects = selectedObjectsVmo;
        return { ...newAddPanelState };
    }
    if( addPanelState ) {
        let newAddPanelState = { ...addPanelState.getValue() };
        if( selectedObjects.length > 0 ) {
            newAddPanelState.sourceObjects = selectedObjects;
        } else {
            newAddPanelState.sourceObjects = null;
        }
        addPanelState.update( newAddPanelState );
    }

    return selectedObjects;
};
/**
 * @internal
 * Get input data for create Occurrence Substitute creation SOA - > createObjects
 *
 * @param {Object} data - the view model data object
 * @param {Object} creationType
 * @param {Object} editHandlerIn
 * @return {Object} createInputData
 */
export let getCreateInputForOccSG = function(  data, creationType, editHandlerIn ) {
    let createInput = addObjectUtils.getCreateInput( data, null, creationType, editHandlerIn );
    let parentBomLinesObject = cdm.getObject( data.parentBomLines[0].uid );

    let propertyNameValues = createInput[0].createData.propertyNameValues;
    Object.keys( propertyNameValues ).forEach( key => {
        propertyNameValues[key] = propertyNameValues[key][0];
    } );

    let fnd0PrimarySet = data.createdSets[0];
    //remove first object from array : as this is primary set
    data.createdSets.shift();
    let fnd0SubstituteSets = [];
    _.forEach( data.createdSets, function( createdSets ) {
        let fnd0SubstituteSetObj = {
            uid : createdSets
        };
        fnd0SubstituteSets.push( fnd0SubstituteSetObj );
    } );

    let createInputData =
    {
        data
    };
    createInputData.data =  {
        boName: 'Fnd0OccSubstGroup',
        stringProps: propertyNameValues,
        tagProps: {
            fnd0PrimarySet:{
                uid:fnd0PrimarySet
            },
            fnd0Structure:{
                uid:parentBomLinesObject.props.bl_bomview_rev.dbValues[0]
            }
        },
        tagArrayProps: {
            fnd0SubstituteSets:fnd0SubstituteSets
        }
    };
    return [ createInputData ];
};

/**
 * @internal
 * To create primary and substitute sets based on input
 * @param {String} fnd0SetId particular set section info
 * @param {Boolean} fnd0IsPrimarySet For primary set : true , For Substitute set : false
 * @param {Array} data all sets Info Array
 * @returns {object} createInputData Primary or Substitute set
 */
function createInputDataForSets( fnd0SetId, fnd0IsPrimarySet, fnd0Components ) {
    let data;
    let createInputData = {
        data
    };
    createInputData.data = {
        boName: 'Fnd0SubstGroupSet',
        stringProps: {
            fnd0SetId: fnd0SetId
        },
        boolProps:{
            fnd0IsPrimarySet:fnd0IsPrimarySet
        },
        tagArrayProps: {
            fnd0Components: fnd0Components
        }
    };

    return createInputData;
}

/**
 * @internal
 * Get input data for create Occurrence Substitute Group Sets creation SOA - > createObjects
 *
 * @param {Object} substituteSetsInfo - To get Substitute elements and setId
 * @param {Object} inputBomLines - For primary elements
 * @return {Object} createInput
 */
export let getCreateInputForSubstituteGroupSets = function( substituteSetsInfo, inputBomLines ) {
    let createInput = [];
    let data;
    let fnd0ComponentsForPrimary = [];
     // Populate Primary Set Input
    for( var obj = 0; obj < inputBomLines.length; obj++ ) {
        let inputbomlineObject = cdm.getObject( inputBomLines[obj].uid );
        let primaryElements = {
            uid : inputbomlineObject.props.bl_real_occurrence.dbValues[0],
            type : inputbomlineObject.type
        };
        fnd0ComponentsForPrimary.push( primaryElements );
    }
    let createInputData = createInputDataForSets('0',true,fnd0ComponentsForPrimary);
    createInput.push( createInputData );

    // Populate Substitute Set Input
    for( var i = 0; i < substituteSetsInfo.setInfoSectionObject.length; i++ ) {
        let fnd0ComponentsForSubstitute = [];
        var setInfoSectionObjectVal = substituteSetsInfo.setInfoSectionObject[i];
        for( var obj = 0; obj < setInfoSectionObjectVal.modelObjects.length; obj++ ) {
            let substituteElements = {
                uid :setInfoSectionObjectVal.modelObjects[obj].props.bl_real_occurrence.dbValues[0],
                type :  setInfoSectionObjectVal.modelObjects[obj].type
            };
            fnd0ComponentsForSubstitute.push( substituteElements );
        }
        let createInputData = createInputDataForSets(substituteSetsInfo.setInfoSectionObject[i].generatedSetId,false,fnd0ComponentsForSubstitute);
        createInput.push( createInputData );
    }
    return createInput;
};

/**
 * @internal
 * Get name of created Occurrence Substitute Group Name from soa output - > createObjects
 *
 * @param {Object} response SOA response
 * @return {String} name of
 */
export let getCreatedOccSGObjectName = function( response ) {
    let OccSubstituteGroupUid = response.ServiceData.created[0];
    return response.ServiceData.modelObjects[OccSubstituteGroupUid].props.object_string.dbValues[0];
};

/**
 * @internal
 * Get substitute group data for the next action. This will be called when the Elements Node under the SubstituteGroup is expanded
 * @param {Object} treeLoadInput Tree Load Input
 * @param {Object} subPanelContext
 * @return {Promise} Resolved with an object containing the results of the operation.
 */
export let loadNextOccSubstituteGroupTree = function( treeLoadInput, selectedElement , i18n) {
    let deferred = awPromiseService.instance.defer();
    buildNextTreeTableStructure( treeLoadInput, selectedElement, i18n, deferred );
    return deferred.promise;
};

/**
 * Calls PerformSearch SOA to build occurrence substitute group tree nodes.
 *
 * e.g  This function builds this structure
 *  - OccSubstGroup1            (if parentNode is instance of Fnd0OccSubstGroup, it will create Elements)
 *       Elements               (if parentNode type == Elements, it will build below structure)
 *          - Child1
 *      - Substitute Set ID : 1 (if parentNode type == Substitute Set ID, it will build below structure)
 *          - Sub1
 *      - Substitute Set ID : 2 (if parentNode type == Substitute Set ID, it will build below structure)
 *          - Sub2
 * @param {Object} treeLoadInput Tree Load Input
 * @param {Object} selectedElement
 * @param {Object} i18n
 * @param {Object} deferred
 * @return {Promise} Resolved with an object containing the results of the operation.
 */
function buildNextTreeTableStructure( treeLoadInput, selectedElement, i18n, deferred ) {

    // e.g  For below if block it created below structure
    // - OccSubstGroup1            (if parentNode is instance of Fnd0OccSubstGroup, it will create below nodes which are not expanded)
    //       - Elements
    //       - Substitute Set ID : 1
    //       - Substitute Set ID : 2
    if ( cmm.isInstanceOf( OccurrenceSubstituteGroup, treeLoadInput.parentNode.modelType ) ) {
        let startReached = true; //true if the first page of the results has been reached.
        let endReached = true; //true if the last page of the results has been reached.
        let vmNodes = [];

        //Creates Element folder uid appending parent uid(we can append anything).
        //This is unique id while creating tree node
        let elementsUid = i18n.Elements + treeLoadInput.parentNode.uid;
        let treeVmNodeElement = createViewModelNode( treeLoadInput, elementsUid, i18n.Elements);
        vmNodes.push( treeVmNodeElement );

        let substituteGroup = treeLoadInput.parentNode.uid;
        let soaInput = populateSoaInput( substituteGroup, selectedElement, 'GetSetsInSubstituteGroup' );
        soaSvc.postUnchecked( 'Internal-AWS2-2023-06-Finder', 'performSearchViewModel5', soaInput ).then(
            function( response ) {
                response.searchResults = JSON.parse( response.searchResultsJSON );
                for ( let inx = 0; inx < response.searchResults.objects.length; inx++ ) {
                    let fnd0setId = response.searchResults.objects[inx];
                    //Get object from set uids, this is required to get display value of set
                    let fnd0setIdObj = cdm.getObject( fnd0setId.uid );

                    //Generate Folder name : e.g Substitute Set ID: 1 (1 is the display value of set)
                    let setName = i18n.substituteSetId + fnd0setIdObj.props.object_string.dbValues[0];

                    //Creates Substitute Set ID folder uid appending parent uid(we can append anything)
                    //This is unique id while creating tree node
                    let setUid = setName + treeLoadInput.parentNode.uid;
                    let treeVmNodeSets = createViewModelNode( treeLoadInput, setUid, setName, fnd0setId);
                    vmNodes.push( treeVmNodeSets );
                }
                let treeLoadResult = awTableTreeSvc.buildTreeLoadResult( treeLoadInput, vmNodes, true, startReached, endReached, null );
                deferred.resolve( {
                    treeLoadResult: treeLoadResult
                } );
            } );

    }
    // e.g Expand Elements folder, it will get primary elements
    // - OccSubstGroup1
    //       - Elements
    //           - child1
    //           - child2
    //       - Substitute Set ID : 1
    //       - Substitute Set ID : 2
     else if ( treeLoadInput.parentNode.type === i18n.Elements ) {
        // When we expand Elements folder, it will get primary elements
        let substituteGroup =  treeLoadInput.parentNode.fnd0OccSubstGroupObj.uid;
        let soaInput = populateSoaInput( substituteGroup, selectedElement, 'ExpandElementsInSubstituteGroup', "true" );
        aceSubstituteGroupService.buildTreeTableStructure( treeLoadInput, soaInput, deferred );
        return deferred.promise;
    }
    // e.g  Expand Substitute Set ID :1 folder, it will get substitute elements for that specific set
    // - OccSubstGroup1
    //       - Elements
    //       - Substitute Set ID : 1
    //           - Sub1
    //       - Substitute Set ID : 2
    else if ( treeLoadInput.parentNode.type.includes( i18n.substituteSetId ) ) {
        // When we expand Substitute Set ID: * folder, it will get substitute elements
        let substituteGroup = treeLoadInput.parentNode.fnd0OccSubstGroupObj.uid;
        let fnd0setId = treeLoadInput.parentNode.fnd0setId.uid; // This is required to pass to soa
        let soaInput = populateSoaInput( substituteGroup, selectedElement, 'GetSubstituteLinesFromSubsituteGroupSet', "true", fnd0setId);
        aceSubstituteGroupService.buildTreeTableStructure( treeLoadInput, soaInput, deferred );
        return deferred.promise;
    }

}

/**
 * Create VM node based on input
 * @param {Object} treeLoadInput Tree Load Input
 * @param {String} objectUid uid of folder
 * @param {String} displayName display name of folder
 * @param {Object} fnd0setId
 * @return {treeVmNode} created vmNode
 */
function createViewModelNode( treeLoadInput, objectUid , displayName, fnd0setId ) {
        let modelObject = new IModelObject( objectUid, 'unknownType' );
        let childNdx = 1;
        let iconURL = iconSvc.getTypeIconURL( Folder );
        let treeVmNode = awTableTreeSvc.createViewModelTreeNode( modelObject.uid, displayName, displayName, treeLoadInput.parentNode.levelNdx + 1, childNdx, iconURL );
        treeVmNode.props = {
            object_string: {
                uiValues: [ displayName ]
            }

        };
        treeVmNode.id = treeVmNode.id + treeLoadInput.parentNode.id + childNdx + treeLoadInput.parentNode.levelNdx;
        let modelParentObj = cdm.getObject( treeLoadInput.parentNode.uid );
        treeVmNode.parentNode = modelParentObj;
        treeVmNode.fnd0OccSubstGroupObj = modelParentObj;
        treeVmNode.fnd0setId = fnd0setId;
        treeVmNode.isLeaf = false;
        return treeVmNode;
}

/**
 * Populates soaInput based on input values
 * @param {Object} substituteGroup Tree Load Input
 * @param {String} selectedElement to create folder
 * @param {String} usecase
 * @param {String} isOccSubstituteGroup
 * @param {Object} inputGroupSet
 * @return {soaInput}
 */
function populateSoaInput( substituteGroup, selectedElement, usecase, isOccSubstituteGroup, inputGroupSet) {
  return {
            columnConfigInput: {
                clientName: 'AWClient',
                clientScopeURI: clientScopeURI
            },
            inflateProperties: true,
            searchInput: {
                maxToLoad: 500,
                maxToReturn: 500,
                providerName: 'Awb0SubstitutesProvider',
                searchFilterMap6: {},
                searchCriteria: {
                    selectedElement: selectedElement,
                    substituteGroup: substituteGroup,
                    usecase: usecase,
                    isOccSubstituteGroup:isOccSubstituteGroup,
                    inputGroupSet:inputGroupSet
                },
                searchFilterFieldSortType: 'Alphabetical'
            }
        };
}

/**
 * @internal
 * Reads allowedPSOccurrenceTypes from addElementState and update occTypeVmProp on extensionVMProps
 * @param {Object} newAddElementState Tree Load Input
 * @return {newAddElementState} updated addElementState
 */
export let setSubstituteElementTypeOnUpdate = ( newAddElementState ) => {
    if( newAddElementState.extensionVMProps )
    {
        return;
    }
    let substituteElementTypeDbValue = newAddElementState.allowedPSOccurrenceTypes[0].uid;
    let occTypeVMProp = _uwPropSrv.createViewModelProperty( 'occ_type', 'Occurrence Type', 'OBJECT', substituteElementTypeDbValue, '');
    occTypeVMProp.value = newAddElementState.allowedPSOccurrenceTypes[0].uid;
    occTypeVMProp.dbValue = newAddElementState.allowedPSOccurrenceTypes[0].uid;
    occTypeVMProp.dbValues = [ newAddElementState.allowedPSOccurrenceTypes[0].uid ];
    occTypeVMProp.valueUpdated = true;
    newAddElementState.extensionVMProps = {
        occ_type: occTypeVMProp
    };
    return newAddElementState;
};

/**
 * @internal
 * Get the backing object of parent of selected element
 * @param {String} parentUid of parent element
 * @return {String}parentBomLines
 */
export let getBomLinesForParentObject = ( parentUid ) => {
    let parentObject = cdm.getObject( parentUid );
    return aceBackingObjectProviderService.getBackingObjectsSync( [ parentObject ] );
};

/**
  * @internal
  * Populate Occurrence Substitute Group Name on panel launch
  * @param {Object} selectedElement
  * @param {String} createType The object type being created
  * @param {String} xrtType Create/saveAs
  * @param {Object} editHandler editHandleroccContext
 */
export let prePopulateOccSubstGrpNameField = ( selectedElement,createType, xrtType, editHandler ) => {
    let soaInput = populateSoaInput( '', selectedElement, 'GenerateSubstituteGroupName' );
    soaSvc.postUnchecked( 'Internal-AWS2-2023-06-Finder', 'performSearchViewModel5', soaInput ).then(
        function( response ) {
            let updatedProps = [];
            let objectName = response.additionalSearchInfoMap.additionalInfoMessages[0];

            let editableProperties = addObjectUtils.getObjCreateEditableProperties( createType, xrtType, [ 'object_name' ], editHandler );
            if( editableProperties.object_name ) {
                let object_name =  { ...editableProperties.object_name };
                object_name.dbValue = objectName;
                object_name.value = objectName;
                object_name.isRequired = true;
                object_name.valueUpdated = true;
                updatedProps.push( object_name );
            }
            addObjectUtils.assignInitialValues( updatedProps, createType, editHandler );
        } );
};

/**
 * @internal
 * Get the previous selected UID object
 * @param {Object} pwaSelection pwa selection Object.
 * @return {Object} It returns the previous selected UID and Previous selection length.
 */
export let updatePreviousSelectedUid = ( pwaSelection ) => {
    return {
        previousSelectedUid: pwaSelection[0].uid,
        previousSelectionLength: pwaSelection.length
    };
};

/**
 * @internal
 * Get the selected elements for SOA
 * @param {Object} selectionData SWA selection.
 * @return {Object} It returns the all selected elements as a string.
 */
export let getSelectedPrimaryAndSubstituteLines = function( selectedObjects ) {
    let allselectedObjects = '';
        _.forEach( selectedObjects, function( selectedObject ) {
            allselectedObjects = allselectedObjects.concat( '|', selectedObject.uid );
        } );
    //remove first leading pipe
    var expression = /^\|+/;

    allselectedObjects = allselectedObjects.replace( expression, '' );
    return allselectedObjects;
};

/**
 * @internal
 * Get substitute set ID for selected substitute elements
 * @param {Object} selectionData SWA selection.
 * @return {Object} It returns selected substitute elmenets set ID.
 */
export let getSubstituteSetID = function( selectionData ) {
    let setID = '';
    _.forEach( selectionData.selected, function( selectedObject ) {
        if( selectedObject.substituteCategory === 'SubstituteLinesFromSubsituteGroupSet' ){
            setID = selectedObject.fnd0setId.uid;
        }
    } );
    return setID;
};

export default exports = {
    getExistingSetsAsInput,
    getSubstituteSetInfo,
    updateGeneratedsetIdOnState,
    updateListWithBomline,
    updateSelectedObjectsOnState,
    getCreateInputForSubstituteGroupSets,
    getCreateInputForOccSG,
    getCreatedOccSGObjectName,
    loadNextOccSubstituteGroupTree,
    buildNextTreeTableStructure,
    setSubstituteElementTypeOnUpdate,
    getBomLinesForParentObject,
    prePopulateOccSubstGrpNameField,
    updatePreviousSelectedUid,
    getSelectedPrimaryAndSubstituteLines,
    getSubstituteSetID
};
