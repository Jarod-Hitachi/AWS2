// @<COPYRIGHT>@
// ===========================================================================
// Copyright 2023.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ===========================================================================
// @<COPYRIGHT>@

/* global
 */

/**
 * A service that has util functions for Project Folder code.
 *
 * @module js/projectFolderUtils
 */

import AwPromiseService from 'js/awPromiseService';
import searchFolderCommonService from 'js/searchFolderCommonService';
import clientDataModel from 'soa/kernel/clientDataModel';
import { DerivedStateResult } from 'js/derivedContextService';
import searchFilterService from 'js/aw.searchFilter.service';
import soaService from 'soa/kernel/soaService';
import searchFolderService from 'js/searchFolderService';
import searchStateHelperService from 'js/searchStateHelperService';
import _ from 'lodash';

export let getObject = ( soaResponse, typeName ) => {
    let modelObjects = soaResponse.modelObjects;
    let object;
    for( const [ key, value ] of Object.entries( modelObjects ) ) {
        if( value.type === typeName ) {
            object = value;
        }
    }
    return object;
};

export let setSearchFolderObjectinState = ( soaResponse, searchFolder ) => {
    let newSearchFolder = { ...searchFolder.getValue() };
    let modelObjects = soaResponse.modelObjects;
    let searchFolderObject;
    for( const [ key, value ] of Object.entries( modelObjects ) ) {
        if( value.type === 'Awp0SearchFolder' ) {
            searchFolderObject = value;
        }
    }
    newSearchFolder.searchFolderObject = searchFolderObject;
    newSearchFolder.awp0SearchType = searchFolderObject && searchFolderObject.props && searchFolderObject.props.awp0SearchType
        ? searchFolderObject.props.awp0SearchType.dbValues[ 0 ] : '0';
    newSearchFolder.clientScopeURI = 'Awp0MyProjectFolders';
    newSearchFolder.columnConfigId = 'projectFoldersColConfig';
    if( newSearchFolder.awp0SearchType && ( newSearchFolder.awp0SearchType === '1' || newSearchFolder.awp0SearchType === '3' ) ) {
        newSearchFolder.clientScopeURI = 'Awp0SearchResults';
        newSearchFolder.columnConfigId = 'searchResultsColConfig';
        newSearchFolder.provider = 'Awp0FullTextSearchProvider';
    } else if ( newSearchFolder.awp0SearchType && ( newSearchFolder.awp0SearchType === '2' || newSearchFolder.awp0SearchType === '4' ) ) {
        newSearchFolder.clientScopeURI = 'Awp0AdvancedSearch';
        newSearchFolder.columnConfigId = 'advancedSearchResultsColConfig';
        newSearchFolder.provider = 'Awp0SavedQuerySearchProvider';
    }
    searchFolder.update( newSearchFolder );
    return true;
};

export let getSearchCriteriaAndFilters = ( searchFolderObject, searchFolderCriteriaVMP, searchFolderFiltersVMP ) => {
    let awp0SearchType = searchFolderObject.props.awp0SearchType.dbValues[ 0 ];
    let awp0Rule = searchFolderObject.props.awp0Rule;
    let uiValues = awp0Rule.uiValues;
    let searchFolderCriteria = _.cloneDeep( searchFolderCriteriaVMP );
    let searchFolderFilters = _.cloneDeep( searchFolderFiltersVMP );
    if(  awp0SearchType === '1' || awp0SearchType === '3'  ) {
        let criteria = uiValues[ 0 ];
        searchFolderCriteria.uiValue = criteria.substring( criteria.indexOf( ':' ) + 1, criteria.length );
    } else if( awp0SearchType === '2' || awp0SearchType === '4' ) {
        searchFolderCriteria.uiValue = uiValues[ 0 ];
    }
    if ( awp0SearchType === '2' || awp0SearchType === '4' ) {
        let uiValue1 = searchFolderCommonService.processAttributes( uiValues );
        searchFolderFilters.uiValue = uiValue1 ? _.join( uiValue1, '\n' ) : '';
    } else{
        let uiValue2 = _.slice( uiValues, 1, uiValues.length );
        searchFolderFilters.uiValue = uiValue2 ? _.join( uiValue2, '\n' ) : '';
    }
    return {
        searchFolderCriteria: searchFolderCriteria,
        searchFolderFilters: searchFolderFilters
    };
};

export let checkIfParentIsProjectTemplate = ( awp0SearchDefinition, searchFolder, ruleTypeValues, projectDataTemplateRuleTypeValues ) => {
    let reportDefintionObject = clientDataModel.getObject( awp0SearchDefinition );
    let updatedTypeValues = _.cloneDeep( ruleTypeValues );
    let params = reportDefintionObject?.props?.rd_parameters?.dbValues;
    let newSearchFolder = searchFolder.getValue();
    if( params && params.includes( 'isProjectDataTemplateType' ) ) {
        newSearchFolder.isParentProjectTemplate = true;
        newSearchFolder.isProjectDataTemplateType = 'true';
        updatedTypeValues = _.cloneDeep( projectDataTemplateRuleTypeValues );
        let indexOfSavedQueryUIDParam = params.indexOf( 'projectDataTemplateSavedQuery' );
        newSearchFolder.savedQuery = {
            value: reportDefintionObject.props.rd_param_values.dbValues[ indexOfSavedQueryUIDParam ],
            name: 'Project Template Query'
        };
        // since the default view is Advanced Search, awp0SearchType needs to be set to saved query provider
        newSearchFolder.awp0SearchType = 'Awp0SavedQuerySearchProvider';
        newSearchFolder.projectDataTemplateSavedQuery = reportDefintionObject.props.rd_param_values.dbValues[ indexOfSavedQueryUIDParam ];
        searchFolder.update( newSearchFolder );
    }
    return {
        isParentProjectTemplate: params && params.includes( 'isProjectDataTemplateType' ),
        ruleTypeValues: updatedTypeValues
    };
};

export let updateSearchStateWithSelectedProject = ( searchState, selectedProjects ) => {
    let newSearchState = searchState.getValue();
    if( selectedProjects?.length === 0 ) {
        delete newSearchState?.activeFilters[ 'WorkspaceObject.project_list' ];
    } else if( selectedProjects?.length === 1 ) {
        let projectFilterStringVal = selectedProjects[0].object.props.project_name.dbValue + ' ( ' + selectedProjects[0].object.props.project_id.dbValue + ' )';
        if( !newSearchState.activeFilters ) {
            newSearchState.activeFilters = {};
        }
        newSearchState.activeFilters[ 'WorkspaceObject.project_list' ] = [ projectFilterStringVal ];
        const selectedFiltersInfo = searchFilterService.buildSearchFiltersFromSearchState( newSearchState.activeFilters );
        newSearchState.filterString = searchFilterService.buildFilterString( newSearchState.activeFilters );
        newSearchState.activeFilterMap = selectedFiltersInfo.activeFilterMap;
    }

    newSearchState.removeProjectsCategoryFromSearchCategories = true;
    searchState.update( newSearchState );
};

export let getInputForSettingProjectDataTemplate = ( response, isActiveTemplate ) => {
    let boolValue = isActiveTemplate.dbValue.toString();
    return [
        {
            object: response.output[ 0 ].objects[ 0 ],
            vecNameVal: [ {
                name: 'awp0isActiveTemplate',
                values: [ boolValue ]
            } ]
        }
    ];
};

export let initActiveFolderFulltextStateInProjectCase = ( searchFolder ) => {
    let newSearchFolder = { ...searchFolder.value };
    if( newSearchFolder.autoApplyFilters === undefined ) {
        newSearchFolder.autoApplyFilters = true;
    }
    if( !newSearchFolder.criteria ) {
        newSearchFolder.criteria = {};
    }
    newSearchFolder.criteria.searchString = '*';
    newSearchFolder.provider = 'Awp0FullTextSearchProvider';
    searchFolderService.setBaseCriteriaParameters( newSearchFolder.criteria );
    let updatedSearchContext = searchStateHelperService.constructBaseSearchCriteria( newSearchFolder );
    newSearchFolder = { ...updatedSearchContext, ...newSearchFolder };
    newSearchFolder.criteriaJSONString = JSON.stringify( newSearchFolder.criteria );
    newSearchFolder.removeProjectsCategoryFromSearchCategories = true;
    newSearchFolder.awp0SearchType = 'Awp0FullTextSearchProvider';
    searchFolder.update( newSearchFolder );
};

// xrtState should not be sent to command toolbar, it should be removed from subPanelContext.
export let getProjectFolderContextForToolbar = ( vmDef, props ) => {
    return [ new DerivedStateResult( {
        ctxParameters: [],
        additionalParameters: [ props.subPanelContext, props.subPanelContext?.searchFolder?.exportPanelContext ],
        compute: () => {
            let subPanelContextCopy = {
                ...props.subPanelContext
            };
            if( subPanelContextCopy?.xrtState ) {
                delete subPanelContextCopy.xrtState;
            }
            return { ...subPanelContextCopy, ...props.subPanelContext?.searchFolder?.exportPanelContext };
        }
    } ) ];
};

export let dragDropToProjectFolder = function( source, target ) {
    let deferred = AwPromiseService.instance.defer();
    let projectUID = target?.uid.split( '..' )[1].split( '+' )[ 0 ];

    const inputData = {
        assignOrRemoveInput: []
    };

    for( const obj of source ) {
        let assignOrRemoveInputObj = {
            contextInfo: {
                selectedTopLevelObject: obj
            },
            projectsToAssign: [
                {
                    uid: projectUID,
                    type: 'TC_Project'
                }
            ],
            projectsForRemoval: [],
            processAsynchronously: false,
            objectsForAssignment: [ obj ],
            objectsToRemoveFromProjects: []
        };
        inputData.assignOrRemoveInput.push( assignOrRemoveInputObj );
    }

    soaService.postUnchecked( 'Core-2017-05-ProjectLevelSecurity', 'assignOrRemoveObjectsFromProjects', inputData )
        .then( function( response ) {
            deferred.resolve( response );
        } );

    return deferred.promise;
};

/**
  * removeFromProject
  * @function removeFromProject
  * @param {Object}selectedProject - Selected Project
  * @param {ARRAY}objectsToBeRemovedFromProject - Selected objects from Project Contents
  * @return promise
  */
export const removeFromProject = ( selectedProject, objectsToBeRemovedFromProject ) => {
    let deferred = AwPromiseService.instance.defer();
    let projectUID = selectedProject?.uid.split( '..' )[ 1 ].split( '+' )[ 0 ];
    const inputData = {
        assignOrRemoveInput: []
    };

    for( const obj of objectsToBeRemovedFromProject ) {
        let assignOrRemoveInputObj = {
            contextInfo: {
                selectedTopLevelObject: {
                    type: obj.type,
                    uid: obj.uid
                }
            },
            projectsToAssign: [],
            projectsForRemoval: [ {
                uid: projectUID,
                type: 'TC_Project'
            } ],
            processAsynchronously: false,
            objectsForAssignment: [],
            objectsToRemoveFromProjects: [ {
                type: obj.type,
                uid: obj.uid
            } ]
        };
        inputData.assignOrRemoveInput.push( assignOrRemoveInputObj );
    }

    soaService.postUnchecked( 'Core-2017-05-ProjectLevelSecurity', 'assignOrRemoveObjectsFromProjects', inputData )
        .then( function( response ) {
            deferred.resolve( response );
        } );

    return deferred.promise;
};

/**
  * removeObjectsFromProjects
  * @function removeObjectsFromProjects
  * @param {ARRAY}objectsToBeRemovedFromProject - Selected objects from Project Contents
  * @return promise
  */
export const removeObjectsFromProjects = ( objectsToBeRemovedFromProject ) => {
    let deferred = AwPromiseService.instance.defer();
    const inputData = {
        assignOrRemoveInput: []
    };

    for( const obj of objectsToBeRemovedFromProject ) {
        let alternateID = obj?.alternateID;
        // Get the project folder uid using the below format alternateID.
        // w0oZy__Ar6dnhD,SR::N::Awp0ProjectSubFolder..3WlZSe3rr6dnhD+AIiZSOXNr6dnhD,SR::N::Awp0ProjectFolder..3WlZSe3rr6dnhD,QAiZy__Ar6dnhD,A0hZy__Ar6dnhD
        // If the alternateID does not include Awp0ProjectFolder.. then the selected object is not part of a project folder. Do not include that object for the SOA input.
        if( alternateID.includes( 'Awp0ProjectFolder..' ) ) {
            let projectUID = alternateID?.split( 'Awp0ProjectFolder..' )[ 1 ].split( ',' )[ 0 ];
            if( projectUID ) {
                let assignOrRemoveInputObj = {
                    contextInfo: {
                        selectedTopLevelObject: {
                            type: obj.type,
                            uid: obj.uid
                        }
                    },
                    projectsToAssign: [],
                    projectsForRemoval: [ {
                        uid: projectUID,
                        type: 'TC_Project'
                    } ],
                    processAsynchronously: false,
                    objectsForAssignment: [],
                    objectsToRemoveFromProjects: [ {
                        type: obj.type,
                        uid: obj.uid
                    } ]
                };
                inputData.assignOrRemoveInput.push( assignOrRemoveInputObj );
            }
        }
    }

    soaService.postUnchecked( 'Core-2017-05-ProjectLevelSecurity', 'assignOrRemoveObjectsFromProjects', inputData )
        .then( function( response ) {
            deferred.resolve( response );
        } );

    return deferred.promise;
};

export const refreshDataProvider = ( dataProvider ) => {
    dataProvider?.resetDataProvider();
};

export let getTC_ProjectObjects = ( soaResponse ) =>{
    let newModelObjects = soaResponse.ServiceData.modelObjects;
    let searchResultObject = {};
    for( const [ key, value ] of Object.entries( newModelObjects ) ) {
        if( value.type === 'TC_Project' ) {
            searchResultObject[key] = value;
        }
    }
    return  searchResultObject;
};

/**
 * set the awp0isActiveTemplate property of Awp0ProjectDataTemplate BO as dirty
 * @returns {Boolean} awp0isActiveTemplate property of Awp0ProjectDataTemplate BO as dirty
 */
export let setIsPropDirty = () => {
    return true;
};

/**
 * setup the setProperties input for awp0isActiveTemplate property of Awp0ProjectDataTemplate BO
 * @param {Object} object - Awp0ProjectDataTemplate object
 * @param {Boolean} isActiveTemplate - boolean value of the awp0isActiveTemplate property of Awp0ProjectDataTemplate BO
 * @returns {Array} setProperties SOA input for setting awp0isActiveTemplate property of Awp0ProjectDataTemplate BO
 */
export let getAwp0IsActiveTemplateForSetProperties = ( object, isActiveTemplate ) => {
    let boolValue = isActiveTemplate.toString();
    return [
        {
            object: object,
            vecNameVal: [ {
                name: 'awp0isActiveTemplate',
                values: [ boolValue ]
            } ]
        }
    ];
};

/**
 * Check if the awp0isActiveTemplate property of Awp0ProjectDataTemplate object needs to be shown on the SWA
 * @param {Object} response SOA response
 * @returns {Boolean} true for showing the property, false for not showing the property.
 */
export let checkIfPropNeedsToBeShown = function( response ) {
    let showProp = false;
    if( response && response.visibleCommandsInfo ) {
        let commands = response.visibleCommandsInfo;
        for( const element of commands ) {
            if( element.commandId === 'Aut0AddProject' ) {
                showProp = true;
                break;
            }
        }
    }
    return showProp;
};

/**
 * Check if the awp0isActiveTemplate property of Awp0ProjectDataTemplate object needs to be shown on the SWA
 * @param {Object} projectDataTemplateObject - the Awp0ProjectDataTemplate object returned in the SOA response
 * @param {ViewModelProperty} awp0isActiveTemplate - the viewmodel property for awp0isActiveTemplate
 * @returns {Object} updated viewmodel property for awp0isActiveTemplate, and also returns the initialValue of the awp0isActiveTemplate property
 */
export let getInitialValueOfIsActiveTemplateProp = ( projectDataTemplateObject, awp0isActiveTemplate ) => {
    let awp0IsActiveTemplateVal = projectDataTemplateObject?.props?.awp0isActiveTemplate?.dbValues[ 0 ] ? projectDataTemplateObject.props.awp0isActiveTemplate.dbValues[ 0 ] : '0';
    let updatedAwp0IsActiveTemplateProp = _.cloneDeep( awp0isActiveTemplate );
    updatedAwp0IsActiveTemplateProp.dbValue = awp0IsActiveTemplateVal === '1';
    updatedAwp0IsActiveTemplateProp.uiValue = projectDataTemplateObject?.props?.awp0isActiveTemplate?.uiValues[ 0 ] ? projectDataTemplateObject.props.awp0isActiveTemplate.uiValues[ 0 ] : 'False';
    return {
        awp0isActiveTemplate: updatedAwp0IsActiveTemplateProp,
        initialValue: updatedAwp0IsActiveTemplateProp.dbValue
    };
};


const projectFolderUtils = {
    getInputForSettingProjectDataTemplate,
    getAwp0IsActiveTemplateForSetProperties,
    getObject,
    getInitialValueOfIsActiveTemplateProp,
    getSearchCriteriaAndFilters,
    setSearchFolderObjectinState,
    checkIfParentIsProjectTemplate,
    updateSearchStateWithSelectedProject,
    initActiveFolderFulltextStateInProjectCase,
    getProjectFolderContextForToolbar,
    dragDropToProjectFolder,
    removeFromProject,
    removeObjectsFromProjects,
    refreshDataProvider,
    getTC_ProjectObjects,
    setIsPropDirty,
    checkIfPropNeedsToBeShown
};

export default projectFolderUtils;
