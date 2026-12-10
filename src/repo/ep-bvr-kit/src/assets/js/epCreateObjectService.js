// @<COPYRIGHT>@
// ==================================================
// Copyright 2020.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 * create object service for EasyPlan.
 *
 * @module js/epCreateObjectService
 */

import clientMetaModel from 'soa/kernel/clientMetaModel';
import soaService from 'soa/kernel/soaService';
import dmService from 'soa/dataManagementService';
import saveInputWriterService from 'js/saveInputWriterService';
import epSaveService from 'js/epSaveService';
import eventBus from 'js/eventBus';
import propPolicySvc from 'soa/kernel/propertyPolicyService';
import appCtxService from 'js/appCtxService';
import cdmSvc from 'soa/kernel/clientDataModel';
import { constants as epBvrConstants } from 'js/epBvrConstants';
import epBvrObjectService from 'js/epBvrObjectService';
import epReloadService from 'js/epReloadService';
import addObjectUtils from 'js/addObjectUtils';
import messagingService from 'js/messagingService';
import { constants as epSaveConstants } from 'js/epSaveConstants';
import _ from 'lodash';
import $ from 'jquery';
const createTypePrefNamePrefix = 'EP_CreateSubtypesForType_';
const EP_CREATE_OBJECT_ASSIGN_PROECT_EVENT = 'epCreateObject.assignProjects';


/**
 * This method returns the type of object to be created based on preference
 * @param { String } objectBaseType - Object base type
 * @param { StringArray } subTypeExclusionList - Exclusion list
 * @param { String } preferenceName - preferenceName for BO types
 * @param { String } errorMessage - preferenceName
 * @return {Object} the type list
 */
export function ensureCreateObjectTypesLoadedJs( objectBaseType, subTypeExclusionList, preferenceName, errorMessage ) {
    const prefName = preferenceName || createTypePrefNamePrefix + objectBaseType;
    const createTypesFromPreference = appCtxService.getCtx( `preferences.${prefName}` );
    if( createTypesFromPreference && createTypesFromPreference.length > 0 && createTypesFromPreference[ 0 ] !== null ) {
        return getAvailableModelTypes( objectBaseType, createTypesFromPreference, subTypeExclusionList ).then( ( types ) => {
            // if there is an error in the list of values and the list is somehow empty
            if ( _.isEmpty( types ) ) {
                // show error with prefName
                messagingService.showError( errorMessage.format( prefName ) );
            }
            return types;
        } );
    }
    return getDefaultAvailableModelTypes( objectBaseType, subTypeExclusionList );
}

/**
 *
 * @param {OBJECT} results fetched types
 * @returns {STRING} stringed all types with ','
 */
export function convertToString( results ) {
    let conversion = '';
    results.forEach( data => conversion += data.name + ',' );
    return conversion.slice( 0, -1 );
}

/**
 * This method returns the available type based on preference values
 * @param { String } objectBaseType - Object Base Type
 * @param { StringArray } values - Value of the preference
 * @param { StringArray } subTypeExclusionList - Exclusion list
 * @return {StringArray} - List of type value strings
 */
function getAvailableModelTypes( objectBaseType, values, subTypeExclusionList ) {
    return soaService.ensureModelTypesLoaded( values )
        .then( () => {
            // convert to model type
            const typesListInfo = _.map( values, type => clientMetaModel.getType( type ) );
            // filter out types that do not exist AND types that don't inherit objectBaseType
            const validTypes = _.filter( typesListInfo, modelType => modelType && modelType.typeHierarchyArray.includes( objectBaseType ) );
            // filter out types that are in subTypeExclusionList
            const filteredModelTypes = filterModelTypes( validTypes, subTypeExclusionList );
            // convert to type uids
            const typeList = _.map( filteredModelTypes, filteredType => filteredType.uid );

            return dmService.loadObjects( typeList ).then( () => {
                return filteredModelTypes;
            } );
        } );
}

/**
 * This method returns the available type based on object type
 * @param { String } objectBaseType - Object base type
 * @param { StringArray } subTypeExclusionList - Exclusion list
 * @return { StringArray } - List of type value strings
 */
function getDefaultAvailableModelTypes( objectBaseType, subTypeExclusionList ) {
    const inputData = {
        input: [ {
            boTypeName: objectBaseType,
            exclusionBOTypeNames: subTypeExclusionList
        } ]
    };

    return soaService.postUnchecked( 'Core-2010-04-DataManagement', 'findDisplayableSubBusinessObjectsWithDisplayNames', inputData )
        .then( function( result ) {
            const typesList = _.map( result.output[ 0 ].displayableBOTypeNames, type => type.boName );
            return getAvailableModelTypes( objectBaseType, typesList );
        } );
}

/**
 * Filter the type list
 *
 * @param {ObjectArray} typeListInfo - Type list object Array
 * @param {StringArray} subTypeExclusionList - List of exclusion strings
 * @returns {String } filtered array
 */
function filterModelTypes( typeListInfo, subTypeExclusionList ) {
    if( subTypeExclusionList && subTypeExclusionList.length > 0 && typeListInfo && typeListInfo.length > 0 ) {
        //find the type to be excluded in the hierarchy of Types to be created, if found object should be filtered out.
        return _.filter( typeListInfo, type => {
            const intersection = _.intersection( subTypeExclusionList, type.typeHierarchyArray );
            return _.isEmpty( intersection );
        } );
    }
    return typeListInfo;
}

/**

 * Clear selected type when user click on type link on create form
 * @returns {String} empty
 */
export function clearSelectedType() {
    eventBus.publish( 'initializeGetCreatableObjectTypesDataProvider' );
    eventBus.publish( EP_CREATE_OBJECT_ASSIGN_PROECT_EVENT, { selectedProjects: [] } );
    return '';
}

/**
 * Register the policy
 *
 * @return {Object}  null
 */
function registerPolicy() {
    const createObjectPolicy = {
        types: [ {
            name: 'ImanItemBOPLine',
            properties: [ {
                name: epBvrConstants.BL_ITEM
            },
            {
                name: epBvrConstants.BL_PARENT
            },
            {
                name: epBvrConstants.BL_SEQUENCE_NO
            },
            {
                name: epBvrConstants.MFG_SUB_ELEMENTS
            }
            ]
        },
        {
            name: epBvrConstants.MFG_PROCESS_STATION,
            properties: [ {
                name: epBvrConstants.MFG_ALLOCATED_OPS
            } ]
        },
        {
            name: epBvrConstants.MFG_BVR_WORKAREA,
            properties: [ {
                name: epBvrConstants.ME_LINKED_BOP
            } ]
        }
        ]

    };
    return propPolicySvc.register( createObjectPolicy );
}

/**
 *
 * @param {Object} data viewmodelData
 * @param {Object} creationType details of selected type
 * @param {Object} editHandler editHandler
 * @returns {Object} propertiesMap
 */
function getItemOrRevisionProperties( data, creationType, editHandler ) {
    const propertiesMap = {};
    data.objCreateInfo = addObjectUtils.getObjCreateInfo( creationType.props.type_name.dbValues[ 0 ], editHandler );
    const createInput = addObjectUtils.getCreateInput( data, null, creationType.props.type_name.dbValues[ 0 ], editHandler );
    const itemProperties = createInput[ 0 ].createData.propertyNameValues;
    const revisionProperties = createInput[ 0 ].createData.compoundCreateInput.revision ? createInput[ 0 ].createData.compoundCreateInput.revision[ 0 ].propertyNameValues : null;
    itemProperties && ( propertiesMap.itemPropMap = itemProperties );
    revisionProperties && ( propertiesMap.revPropMap = revisionProperties );
    return propertiesMap;
}

/**
 * Calls the save service to create the object.
 * @param {Object} viewModelData - The panel's view model object
 * @param { Object } connectedTo - The object to connect
 * @param { String } policyId - policy Id
 * @param { Object } workPackage - workPackage
 * @param { String } newObjectId - newObjectId
 * @param { Object } predecessor - predecessor object
 * @param { boolean } isResequenceNeeded - flag to check resequencing of objects
 * @param { Object } targetAssembly - target assembly to connect to
 * @param { String } creationType - creationType
 * @returns {Promise} create promise
 */
export function createObject( viewModelData, connectedTo, policyId, workPackage, newObjectId, predecessor, isResequenceNeeded, targetAssembly, creationType ) {
    let relModelObject;
    let relatedObjects;
    const data = viewModelData.getData();
    const object = {
        id: newObjectId,
        Type: creationType.props.type_name.dbValues[ 0 ]
    };
    if( connectedTo ) {
        object.connectTo = connectedTo.uid;
        relModelObject = {
            uid: connectedTo.uid,
            type: connectedTo.type
        };
        relatedObjects = [ relModelObject ];
    }
    const propertiesMap = getItemOrRevisionProperties( data, creationType );
    policyId.dbValue = registerPolicy();
    const saveWriter = saveInputWriterService.get();
    saveWriter.addCreateObject( object, propertiesMap );

    // Add resequence modify section
    //TODO :Resquencing of operations should be handled from server.Once that is done , this section should be removed.

    if( predecessor ) {
        if( typeof predecessor === 'string' ) {
            predecessor = JSON.parse( predecessor )[ 0 ];
        }
        const resequencedChildren = connectedTo && connectedTo.uid !== predecessor.uid && isResequenceNeeded && addObjectsToResequence( predecessor, connectedTo, object, saveWriter );
        relatedObjects = resequencedChildren ? relatedObjects.concat( resequencedChildren ) : relatedObjects;
        const epAllowAutoRegenerateFN = appCtxService.getCtx( 'preferences.EP_AllowAutoRegenerateFindNumbers' );
        if( epAllowAutoRegenerateFN && epAllowAutoRegenerateFN[ 0 ] === 'true' ) {
            addRegenarateFindNumberInput( saveWriter, connectedTo );
        }
    }
    if( workPackage ) {
        const ccObject = {
            id: [ workPackage ]
        };
        const objectToAddInCC = {
            Add: [ object.id ],
            revisionRule: [ appCtxService.ctx.userSession.props.awp0RevRule.value ]
        };
        const ccModelObject = cdmSvc.getObject( workPackage );
        const revRuleObj = cdmSvc.getObject( appCtxService.ctx.userSession.props.awp0RevRule.value );
        if( relatedObjects ) {
            relatedObjects = [ ...relatedObjects, ccModelObject, revRuleObj ];
        } else {
            relatedObjects = [ ccModelObject, revRuleObj ];
        }
        saveWriter.addObjectToCC( ccObject, objectToAddInCC );
    }

    if( targetAssembly ) {
        const newObj = {
            id: newObjectId
        };

        const targetAsm = {
            targetObjects: targetAssembly.uid
        };

        relModelObject = {
            uid: targetAssembly.uid,
            type: targetAssembly.type
        };
        relatedObjects && relatedObjects.push( relModelObject );

        saveWriter.associateWIToAssembly( newObj, targetAsm );
    }

    return epSaveService.saveChanges( saveWriter, true, relatedObjects ).then( function( serviceResponse ) {
        propPolicySvc.unregister( policyId.dbValue );
        let saveSuccessful = false;
        let createdObjectItem = {};
        // Function - To fetch the item of the created node assigned at creation of the project.
        if( serviceResponse ) {
            saveSuccessful = serviceResponse.saveResults && serviceResponse.saveResults.length > 0;
            if( serviceResponse.saveEvents && serviceResponse.saveEvents.length > 0 ) {
                const newObject = serviceResponse.saveEvents.filter( event => event.eventType === epSaveConstants.CREATE_EVENT )
                    .flatMap( event => cdmSvc.getObject( event.eventObjectUid ) );
                createdObjectItem = newObject && newObject[ 0 ].uid && newObject[ 0 ]?.props?.bl_item?.dbValues[ 0 ] ? cdmSvc.getObject( newObject[ 0 ].props.bl_item.dbValues[ 0 ] ) : {};
            }
            // In case of object creation on manage workpackage page no save events are returned
            else if (serviceResponse.saveResults && serviceResponse.saveResults.length > 0)  {
                let createdObjectUID = serviceResponse.saveResults.find(result => result.clientID === object.id).saveResultObject.uid;
                if(createdObjectUID) {
                    createdObjectItem = cdmSvc.getObject(createdObjectUID );
                }
             }
        }
        return {
            saveSuccessful: saveSuccessful,
            createdObjectItem: createdObjectItem
        };
    } );
}

/**
 *
 * @param {Object} before Paste before
 * @param {Object} parent Parent
 * @param {Object} newObj new object
 * @param {Object} saveWriter save writer object
 * @returns {Object} resquence data
 */
function addObjectsToResequence( before, parent, newObj, saveWriter ) {
    const children = epBvrObjectService.getSequencedChildren( parent, epBvrConstants.MFG_SUB_ELEMENTS );
    if( children && children.length > 0 ) {
        const index = children.findIndex( child => child.uid === before.uid );
        //Before object
        const beforeObject = children[ index ];
        let beforeObjectFindNo = beforeObject ? Number( beforeObject.props.bl_sequence_no.dbValues[ 0 ] ) : 0;

        //After object
        let afterObject = children[ index + 1 ];
        let afterObjectFindNo = afterObject ? Number( afterObject.props.bl_sequence_no.dbValues[ 0 ] ) : 0;

        let newObjectFindNo;
        if( index === children.length - 1 ) {
            const base_Seq_no = Number( children[ children.length - 1 ].props.bl_sequence_no.dbValues[ 0 ] );
            const seq_no_interval = 10;
            newObjectFindNo = Number( base_Seq_no + seq_no_interval );
        } else {
            //find the average of before and after object
            newObjectFindNo = Math.round( ( beforeObjectFindNo + afterObjectFindNo ) / 2 );
        }
        modifySequenceNumberProperty( newObj.id, newObjectFindNo, saveWriter );
    }
    return children;
}

const modifySequenceNumberProperty = ( objUid, seq_no, saveWriter ) => {
    const seqArray = new Array( String( seq_no ) );
    saveWriter.addModifiedProperty( objUid, epBvrConstants.BL_SEQUENCE_NO, seqArray );
};

/**
 *
 * @param {*} viewModelData viewModelData
 * @returns {Object} object to assign
 */
export function generateObjectToAssign( viewModelData ) {
    const data = viewModelData.getData();
    if( data.saveResults && data.saveEvents.length > 0 ) {
        const creaedObjectUId = data.saveResults[ 1 ].saveResultObject.uid;
        let uid;
        data.saveEvents.forEach( saveEvents => {
            if( saveEvents.eventType === 'modifyPrimitiveProperties' && saveEvents.eventData[ 0 ] === 'bl_item' ) {
                uid = saveEvents.eventData[ 1 ];
            }
        } );
        return {
            type: data.ServiceData.modelObjects[ creaedObjectUId ].type,
            uid: uid
        };
    }
    return undefined;
}

const filterProjectList = ( filterString, projectList ) => {
    let filteredProjectCCs = [];
    let projectNamesMap = {};
    if( filterString.length > 0 ) {
        const projectCCNames = projectList.map( cc => {
            const ccName = cc.props.object_string.dbValues[ 0 ];
            projectNamesMap[ ccName ] = cc;
            return ccName;
        } );

        const filteredProjectNames = projectCCNames.filter( element => {
            return element.toLowerCase().indexOf( filterString.toLowerCase() ) !== -1;
        } );

        filteredProjectCCs = filteredProjectNames.map( ccName => projectNamesMap[ ccName ] );
    }
    return filteredProjectCCs[ 0 ];
};

/**
 * showAssignedProject
 * @param {*} availableProject available Project
 * @param {*} selectedProject selected Project
 */
export function showAssignedProject( availableProject, selectedProject ) {
    const assignedProjects = selectedProject.map( element => filterProjectList( element.cellHeader1, availableProject ) );

    eventBus.publish( EP_CREATE_OBJECT_ASSIGN_PROECT_EVENT, { selectedProjects: assignedProjects } );
}

/**
 * removeSelectedProject
 * @param {*} projectToRemove project To Remove
 * @param {*} projectList projects List
 */
export function removeSelectedProject( projectToRemove, projectList ) {
    projectList = projectList.assignedProjectList && projectList.assignedProjectList.dbValues ? projectList.assignedProjectList.dbValues : projectList;
    const projectArray = projectList.filter( project => projectToRemove.uid !== project.uid );
    eventBus.publish( EP_CREATE_OBJECT_ASSIGN_PROECT_EVENT, { selectedProjects: projectArray } );
}

/**
 * registerReloadSectionForCreate
 * @param {*} name name
 * @param {*} type type
 * @param {*} newObjectID  newObjectID
 * @param {*} additionalLoadParams additionalLoadParams
 */
export function registerReloadSectionForCreate( name, type, newObjectID, additionalLoadParams ) {
    if( !type ) { return; }
    if( typeof type === 'string' ) {
        type = JSON.parse( type );
    }

    type = type.epCreate ? type.epCreate : type;

    // If the reloadType/s is supposed to be registered for new objectUID,
    // then it will be empty at this point. Lets fill it. & Don't modify orginal subPanelContext
    let reloadTypes = _.cloneDeep( type );
    reloadTypes = Array.isArray( reloadTypes ) ? reloadTypes : [ reloadTypes ];
    reloadTypes.forEach( ( reloadType ) => {
        if( !reloadType.object ) {
            reloadType.object = newObjectID;
            reloadType.additionalLoadParams = additionalLoadParams;
        }
    } );
    epReloadService.registerReloadInput( name, reloadTypes );
}

/**
 * Add regenerate input to save input writer
 *
 * @param {Object} saveInputWriter save input writer
 * @param {Object} parentObj Parent obj
 */
function addRegenarateFindNumberInput( saveInputWriter, parentObj ) {
    saveInputWriter.regenerateFindNumber( {
        objectUid: parentObj.uid,
        startNumber: '10',
        increment: '10',
        isBasedOnFlows: 'false',
        isKeepParallelFindNumber: 'false',
        isRecursive: 'false'
    } );
}

/**
 * focusObjectName
 */
export function focusObjectName() {
    const nameTextArea = $( '.aw-epCreateObject-panel textarea[name="object_name"]' );
    setTimeout( () => {
        nameTextArea.trigger( 'focus' );
        nameTextArea.trigger( 'select' );
    }, 500 );
}

export default {
    ensureCreateObjectTypesLoadedJs,
    convertToString,
    clearSelectedType,
    createObject,
    showAssignedProject,
    registerReloadSectionForCreate,
    removeSelectedProject,
    generateObjectToAssign,
    focusObjectName
};
