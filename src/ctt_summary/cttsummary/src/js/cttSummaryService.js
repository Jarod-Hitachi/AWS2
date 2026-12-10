import appCtxSvc from 'js/appCtxService';
import cdm from 'soa/kernel/clientDataModel';
import soaSvc from 'soa/kernel/soaService';
import messagingSvc from 'js/messagingService';
import eventBus from 'js/eventBus';

var exports = {};

export let resolveTargetRevisionUid = function() {
    var selected = appCtxSvc.getCtx( 'selected' );
    if( !selected ) {
        return null;
    }

    // Direct selection of P99_CTT_Prod_DocRevision
    if( selected.modelType && selected.modelType.typeHierarchyArray &&
        selected.modelType.typeHierarchyArray.indexOf( 'P99_CTT_Prod_DocRevision' ) > -1 ) {
        return selected.uid;
    }

    // BOM line — resolve underlying object
    if( selected.props && selected.props.awb0UnderlyingObject ) {
        var underlyingUid = selected.props.awb0UnderlyingObject.dbValues[ 0 ];
        if( underlyingUid ) {
            var underlyingObj = cdm.getObject( underlyingUid );
            if( underlyingObj && underlyingObj.modelType &&
                underlyingObj.modelType.typeHierarchyArray &&
                underlyingObj.modelType.typeHierarchyArray.indexOf( 'P99_CTT_Prod_DocRevision' ) > -1 ) {
                return underlyingUid;
            }
        }
    }

    return null;
};

/**
 * Refresh the dataset attached via a given relation so CDM cache
 * picks up the new ImanFile (named reference).
 * @param {string} targetUid - UID of the P99_CTT_Prod_DocRevision
 * @param {string} relationName - e.g. 'P99_CTT_Summary' or 'P99_CTT_Report'
 */
var _refreshAttachedDataset = function( targetUid, relationName ) {
    return soaSvc.post( 'Core-2007-09-DataManagement', 'expandGRMRelationsForPrimary', {
        primaryObjects: [ { uid: targetUid, type: 'P99_CTT_Prod_DocRevision' } ],
        pref: {
            expItemRev: false,
            returnRelations: true,
            info: [ {
                relationTypeName: relationName,
                otherSideObjectTypes: [ 'Dataset' ]
            } ]
        }
    } ).then( function( grmResponse ) {
        var datasetUids = [];
        if( grmResponse && grmResponse.output ) {
            for( var i = 0; i < grmResponse.output.length; i++ ) {
                var relData = grmResponse.output[ i ].relationshipData;
                if( relData ) {
                    for( var j = 0; j < relData.length; j++ ) {
                        var relObjs = relData[ j ].relationshipObjects;
                        if( relObjs ) {
                            for( var k = 0; k < relObjs.length; k++ ) {
                                if( relObjs[ k ].otherSideObject ) {
                                    datasetUids.push( { uid: relObjs[ k ].otherSideObject.uid } );
                                }
                            }
                        }
                    }
                }
            }
        }

        if( datasetUids.length > 0 ) {
            return soaSvc.post( 'Core-2007-01-DataManagement', 'refreshObjects', {
                objects: datasetUids
            } );
        }
    } );
};

/**
 * Shared helper: resolve target, read preference, create workflow, refresh CDM.
 * @param {string} prefName - TC preference holding the workflow template name
 * @param {string} workflowDisplayName - Display name for the workflow instance
 * @param {string} relationName - Relation to refresh after completion
 */
var _launchCttWorkflow = function( prefName, workflowDisplayName, relationName ) {
    var targetUid = exports.resolveTargetRevisionUid();
    if( !targetUid ) {
        messagingSvc.showError( 'Selected object is not a valid CTT Product Document Revision.' );
        return;
    }

    var templatePref = appCtxSvc.getCtx( 'preferences.' + prefName );
    var templateName = '';
    if( templatePref && templatePref.length > 0 ) {
        templateName = templatePref[ 0 ];
    }

    var input = {
        startImmediately: true,
        observerKey: 'ObserverKey',
        name: workflowDisplayName,
        subject: '',
        description: '',
        contextData: {
            processTemplate: templateName,
            attachmentCount: 1,
            attachments: [ targetUid ],
            attachmentTypes: [ 1 ]
        }
    };

    return soaSvc.post( 'Workflow-2008-06-Workflow', 'createInstance', input )
        .then( function() {
            return _refreshAttachedDataset( targetUid, relationName );
        } )
        .then( function() {
            eventBus.publish( 'cdm.relatedModified', {
                relatedModified: [ targetUid ]
            } );
        } );
};

// Action 1: Generate Summary
export let launchCttWorkflow = function() {
    return _launchCttWorkflow(
        'WRKFLW_CTT_Summary_default_template',
        'Generate CTT Summary',
        'P99_CTT_Summary'
    );
};

// Action 2: Generate Report
export let launchCttReportWorkflow = function() {
    return _launchCttWorkflow(
        'WRKFLW_CTT_Report_default_template',
        'Generate CTT Report',
        'P99_CTT_Report'
    );
};

export default exports = {
    resolveTargetRevisionUid,
    launchCttWorkflow,
    launchCttReportWorkflow
};
