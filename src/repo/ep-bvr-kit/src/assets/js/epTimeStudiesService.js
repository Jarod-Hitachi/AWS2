// Copyright (c) 2024 Siemens

import appCtxService from 'js/appCtxService';
import epLoadInputHelper from 'js/epLoadInputHelper';
import epLoadService from 'js/epLoadService';
import cdm from 'soa/kernel/clientDataModel';
import mfeFilterAndSortSvc from 'js/mfeFilterAndSortService';
import AwPromiseService from 'js/awPromiseService';
import epVariantConfigurationService from 'js/epVariantConfigurationService';
import epValidationModeUtil from 'js/epValidationModeUtil';
import epActivitiesService from 'js/epActivitiesService';
import mfeTypeUtils from 'js/utils/mfeTypeUtils';
import mfeTableService from 'js/mfeTableService';

/**
 * EP Time Studies service
 *
 * @module js/epTimeStudiesService
 */


const SHOW_TIME_STUDIES_TABLE_TOGGLE = 'epPageContext.showTimeStudies';
const GET_TIMESTUDIES_LOAD_TYPE = 'PlanningStudies';
const STUDY_REVISION_TYPE = 'Mfg0TimeStudyRevision';
const STUDY_STRUCTURE_CONTEXT_TYPE = 'Mfg0StudyStructureContext';

let studyRevToStudySCMap = {};

const propertiesForNumericSort = [
    'awb0RevisionLastModifiedDate'
];
/**
 * toggle Time Studies Mode
 */
export function toggleTimeStudiesTable(  ) {
    let timeStudiesTableDisplayed = appCtxService.getCtx( SHOW_TIME_STUDIES_TABLE_TOGGLE ) ? appCtxService.getCtx( SHOW_TIME_STUDIES_TABLE_TOGGLE ) : false;

    // In case other panel is currently active - close it
    if( timeStudiesTableDisplayed === false ) {
        closeOtherPanels();
    }

    appCtxService.updatePartialCtx( SHOW_TIME_STUDIES_TABLE_TOGGLE, !timeStudiesTableDisplayed );
}

/**
 * In case other panel is currently active - close it
 */
function closeOtherPanels() {
    epVariantConfigurationService.closeVariantConfigurationPanel();
    epValidationModeUtil.closeValidationPanel();
    epActivitiesService.toggleActivitiesTable( null );
}

/**
 * Close the Time Studies panel
 */
export function closeTimeStudiesPanel() {
    appCtxService.unRegisterCtx( SHOW_TIME_STUDIES_TABLE_TOGGLE );
}

/**
 *
 * @param {String} contextProcess context process for loading activities
 * @param {object} sortCriteria - the sort criteria object
 * @param {object} columnFilters - the column filters object
 * @return {promise} a promise object
 */
export function loadTimeStudies( contextProcess, sortCriteria, columnFilters ) {
    if( contextProcess && contextProcess.uid && mfeTypeUtils.isOfType( contextProcess, 'Mfg0BvrProcessStation' ) ) {
        studyRevToStudySCMap = [];
        return getTimeStudies( contextProcess ).then(
            ( listOfTimeStudies ) => filterAndSortTimeStudies( listOfTimeStudies, sortCriteria, columnFilters )
        );
    }
    //else - nothing is selected, so clean up
    studyRevToStudySCMap = [];
    return AwPromiseService.instance.resolve( null );
}
/**
 *
 * @param {String} contextProcess context process for loading activities
 * @returns {Array} list of activities
 */
async function getTimeStudies( contextProcess ) {
    const loadTypeInputs = epLoadInputHelper.getLoadTypeInputs( GET_TIMESTUDIES_LOAD_TYPE, contextProcess.uid );
    return epLoadService.loadObject( loadTypeInputs, false ).then( function( result ) {
        return getTimeStudiesFromResult( result );
    } );
}

/**
 *
 * @param {map} result soa result
 * @returns {Array} list of activities
 */
function getTimeStudiesFromResult( result ) {
    const listOfStudyObjects = [];
    result.loadedObjectsMap && Object.keys( result.loadedObjectsMap ).length > 0 &&
        result.loadedObjectsMap.loadedObject.forEach( studyRevModelObj => {
            const objType = cdm.getObject( studyRevModelObj.uid );
            listOfStudyObjects.push( {
                type: objType.type,
                uid: objType.uid
            } );
            result.relatedObjectsMap[studyRevModelObj.uid].additionalPropertiesMap2.structureContext.map( structureContextUid => {
                studyRevToStudySCMap[studyRevModelObj.uid] = structureContextUid;
                return cdm.getObject( structureContextUid );
            } );
        } );

    return listOfStudyObjects;
}


/**
 * @param {ModelObject[]} listOfTimeStudies - a given set of modelObjects
 * @param {object[]} sortCriteria - the sort criteria object array
 * @param {object[]} columnFilters - the filters object array
 * @return {modelObject[]} a filtered array of modelObjects
 */
function filterAndSortTimeStudies( listOfTimeStudies, sortCriteria, columnFilters ) {
    let filteredList = listOfTimeStudies;
    if( columnFilters && columnFilters.length > 0 ) {
        columnFilters.forEach( ( filter ) => {
            if( propertiesForNumericSort.includes( filter.columnName ) ) {
                filteredList = mfeFilterAndSortSvc.numericFiltersManager( filter, filteredList );
            } else {
                filteredList = mfeFilterAndSortSvc.filterModelObjects( filteredList, columnFilters );
            }
        } );
    }
    if( sortCriteria && sortCriteria[ 0 ] ) {
        const { fieldName } = sortCriteria[ 0 ];
        if( propertiesForNumericSort.includes( fieldName ) ) {
            return mfeFilterAndSortSvc.sortModelObjectsBasedOnStringNumericValue( filteredList, sortCriteria );
        }
    }
    return mfeFilterAndSortSvc.sortModelObjects( filteredList, sortCriteria );
}
/**
 * Get the study structureContextUid by the study mode object uid
 *
 * @param {String} studyUid the study mode object uid
 *
 * @returns {String} the study structureContextUid
 */
export function getStudyStructureContextUid( studyUid ) {
    return studyRevToStudySCMap[ studyUid ];
}

/**
 * Extract and map from the create study response the revision and SC and add to dataProvider the new study
 * @param {Objects} result response from create
 * @param {Objects} dataProvider dataProvider
 */
export function handleCreateStudyEvent( result, dataProvider ) {
    let studyRevisionObject = '';
    let studyStructureContextObj = '';
    if( result.Mfg0StudyLinkRel && result.Mfg0StudyLinkRel.eventType === 'modifyRelations' ) {
        result.Mfg0StudyLinkRel.relatedEvents.create.forEach( objectId => {
            if ( mfeTypeUtils.isOfType( cdm.getObject( objectId ), STUDY_REVISION_TYPE ) ) {
                studyRevisionObject = cdm.getObject( objectId );
            } else if ( mfeTypeUtils.isOfType( cdm.getObject( objectId ), STUDY_STRUCTURE_CONTEXT_TYPE ) ) {
                studyStructureContextObj = cdm.getObject( objectId );
            }
        } );
        if ( studyRevisionObject && studyStructureContextObj ) {
            studyRevToStudySCMap[ studyRevisionObject.uid ] = studyStructureContextObj.uid;
            mfeTableService.addToDataProvider( [ studyRevisionObject.uid ], dataProvider, true );
        }
    }
}

export default {
    handleCreateStudyEvent,
    loadTimeStudies,
    toggleTimeStudiesTable,
    getTimeStudiesFromResult,
    filterAndSortTimeStudies,
    closeTimeStudiesPanel,
    getStudyStructureContextUid
};
