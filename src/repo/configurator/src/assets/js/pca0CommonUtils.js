// Copyright (c) 2022 Siemens

/**
 * File for common configurator utils.
 *
 * @module js/pca0CommonUtils
 */
import appCtxService from 'js/appCtxService';
import assert from 'assert';
import awPromiseService from 'js/awPromiseService';
import { constants as veConstants } from 'js/pca0VariabilityExplorerConstants';
import dmService from 'soa/dataManagementService';
import editHandlerService from 'js/editHandlerService';
import eventBus from 'js/eventBus';
import { getBaseUrlPath } from 'app';
import iconSvc from 'js/iconService';
import localeService from 'js/localeService';
import messagingService from 'js/messagingService';
import pca0CommonConstants from 'js/pca0CommonConstants';
import pca0Constants from 'js/Pca0Constants';
import pca0EnumeratedFeatureService from 'js/pca0EnumeratedFeatureService';
import policySvc from 'soa/kernel/propertyPolicyService';
import soaSvc from 'soa/kernel/soaService';
import uwPropertyService from 'js/uwPropertyService';
import _ from 'lodash';

const localeTextBundle = localeService.getLoadedText( 'ConfiguratorCommonMessages' );

/**
 * Single column validation (header custom menu)
 * @param {Object} validatedColumn - Column that was validated
 * @param {Object} validationSoaResponse - Validation SOA response
 * @param {Object} validationProps - Validation Properties container
 * @param {Object} variabilityProps - VM atomic data <variabilityProps>
 * @param {Object} localeTextBundle - locale i18n text bundle for 'ConfiguratorMessages'
 * @param {String} currentView - tells us in which view we are. This is needed to give appropriate message popup
 */
let _postProcessColumnValidation = ( validatedColumn, validationSoaResponse, validationProps, variabilityProps, localeTextBundle, currentView ) => {
    let validatedColumnUID = validatedColumn.field;
    let viewModelObject = variabilityProps.soaResponse.viewModelObjectMap[ validatedColumnUID ];
    let displayValue = !_.isUndefined( viewModelObject ) && !_.isUndefined( viewModelObject.displayName ) ? viewModelObject.displayName : validatedColumn.displayName;

    // if isSplitColumn, use originalColumnName for display purposes
    if( validatedColumn.isSplitColumn ) {
        let origViewModelObject = variabilityProps.soaResponse.viewModelObjectMap[ validatedColumn.originalColumnName ];
        displayValue = !_.isUndefined( origViewModelObject ) && !_.isUndefined( origViewModelObject.displayName ) ? origViewModelObject.displayName : validatedColumn.displayName;
    }

    let columnValidationOutput = validationSoaResponse[ validatedColumnUID ];
    if( columnValidationOutput.criteriaStatus ) {
        if( currentView === pca0Constants.GRID_CONSTANTS.VARIANT_CONDITION ) {
            messagingService.showInfo( localeTextBundle.validationSuccessful.replace( '{0}', displayValue ) );
        } else if( currentView === veConstants.GRID_CONSTANTS.CONSTRAINTS ) {
            messagingService.showInfo( localeTextBundle.constraintValidationSuccessful.replace( '{0}', displayValue ) );
        }
    } else {
        let displayMessage = '';
        let valueToViolations = columnValidationOutput.valueToViolations;
        if( !_.isUndefined( valueToViolations ) && valueToViolations.hasOwnProperty( validatedColumnUID ) ) {
            let messages = valueToViolations[ validatedColumnUID ].messages;
            for( let ix = 0; ix < messages.length; ix++ ) {
                if( displayMessage !== '' ) {
                    displayMessage += '\n\n';
                }
                displayMessage += `${ix + 1}) ${messages[ ix ]}`;
            }
        }

        // Update validation map for column being validated only
        // Keep unmodified violation messages for other columns
        validationProps.columnToValidationMap[ validatedColumnUID ] = displayMessage;

        messagingService.showError( localeTextBundle.validationForExpressionFailed.replace( '{0}', displayValue ) );
    }
};

/**
 * Initial Validation (toolbar)
 * @param {Object} validationSoaResponse - Validation SOA response
 * @param {Object} validationProps - Validation Properties container
 * @param {Object} variabilityProps - VM atomic data <variabilityProps>
 * @param {Object} localeTextBundle - locale i18n text bundle for 'ConfiguratorMessages'
 * @param {String} currentView - tells us in which view we are. This is needed to give appropriate message popup
 * @param {Object} validationFlags - flag for validation states
 */
let _postProcessInitialValidation = ( validationSoaResponse, validationProps, variabilityProps, localeTextBundle, currentView, validationFlags ) => {
    let atleastOneFailed = false;

    // Clean columnValidationMap: reset column validation tooltips
    let columnToValidationMap = {};

    let originalColumnUID;
    for( let columnUID in validationSoaResponse ) {
        let column = validationSoaResponse[ columnUID ];
        if( column.criteriaStatus === false ) {
            originalColumnUID = exports.getOriginalColumnKeyFromSplitColumnKey( columnUID );
            let viewModelObject = variabilityProps.soaResponse.viewModelObjectMap[ originalColumnUID ];

            let displayValue = !_.isUndefined( viewModelObject ) && !_.isUndefined( viewModelObject.displayName ) ?
                viewModelObject.displayName : _getColumnDisplayName( variabilityProps.columnProperties, columnUID );
            let displayMessage = localeTextBundle.initialValidationForExpressionFailed.replace( '{0}', displayValue );
            columnToValidationMap[ columnUID ] = displayMessage;

            if( !atleastOneFailed ) {
                atleastOneFailed = true;
            }
        }
    }

    // Update entire validation Map
    validationProps.columnToValidationMap = columnToValidationMap;

    if( atleastOneFailed ) {
        messagingService.showError( localeTextBundle.multiValidationTooltip );
    } else {
        if( currentView === pca0Constants.GRID_CONSTANTS.VARIANT_CONDITION ) {
            messagingService.showInfo( localeTextBundle.multiValidationSuccessful );
        } else if( currentView === veConstants.GRID_CONSTANTS.CONSTRAINTS ) {
            if( validationFlags ) {
                messagingService.showInfo( localeTextBundle.multiConstraintsValidationSuccessful + ' (' + localeTextBundle.validateArithmeticConstraint + ')' );
            } else{
                messagingService.showInfo( localeTextBundle.multiConstraintsValidationSuccessful );
            }
        }
    }
};

/**
 * Returns the display name of a column based on its UID.
 * @param {Array} columnProperties - An array of objects representing the properties of each column.
 * @param {String} columnUID - The unique identifier of the column for which to retrieve the display name.
 * @returns {String} The display name of the column, or the column UID if no display name is found in the column properties.
 */
let _getColumnDisplayName = ( columnProperties, columnUID ) => {
    // If columnProperties is empty, return columnUID
    if( _.isEmpty( columnProperties ) ) {
        return columnUID;
    }
    // Loop through each column property
    for( const columnProperty of columnProperties ) {
        if( columnProperty.propertyUid === columnUID ) {
            return columnProperty.propertyDisplayName;
        }
    }
    // If no matching property is found, return columnUID
    return columnUID;
};

/**
 * Format Display Name property for Free Form - Date type VMO
 * @param {Object} viewModelObject - View Model Object
 */
let _formatFreeFormDateDisplayName = function( viewModelObject ) {
    let displayName = viewModelObject.displayName;
    const result = displayName.split( ' ' );
    if( result.length > 1 ) {
        const fromOp = result[ 0 ];
        const fromDate = result[ 1 ];
        const toOp = result[ 3 ];
        const toDate = result[ 4 ];
        const fromDateStr = exports.getFormattedDateFromUTC( fromDate );
        displayName = fromOp + ' ' + fromDateStr;
        if( result[ 3 ] && result[ 4 ] ) {
            const toDateStr = exports.getFormattedDateFromUTC( toDate );
            displayName += ' & ' + toOp + ' ' + toDateStr;
        }
    } else {
        displayName = exports.getFormattedDateFromUTC( displayName );
    }
    viewModelObject.displayName = displayName;
};

/**
 * Function to know if input node is free form selection or enumerated range selection or unconfigured selection.
 * @param {Object} props - node props
 * @return {Boolean} true if a node is freeform \ enumerated range \ unconfigured selection.
 */
let _isSelectionFreeFormOrRangeOrUnconfigured = function( props ) {
    if( props && ( props.isFreeFormSelection && props.isFreeFormSelection[ 0 ] ||
            props.isEnumeratedRangeExpressionSelection && props.isEnumeratedRangeExpressionSelection[ 0 ] ||
            props.isUnconfigured && props.isUnconfigured[ 0 ] ) ) {
        return true;
    }
    return false;
};

/**
 * Scenario: MatrixRule in Subject section
 * Update map of selected feature dispositions: it will be used to build Family Summary string
 * @param {Object} selectionState selectionState of selected item from dropdown
 * @param {Object} summarySelectionMap map of selected Feature dispositions
 * @param {String} selectedItemDisplayName vmo displayName to append
 * @param {Array} featureDispositionsLov - LOV for feature dispositions
 * @param {Array} matrixRuleSubjectDelimitersLov - LOV for MatrixRule Delimiters for subject section
 */
let _updateSummaryFeatureDispositionSelectionMap = ( selectionState, summarySelectionMap, selectedItemDisplayName, featureDispositionsLov, matrixRuleSubjectDelimitersLov ) => {
    // Context holds information about all dispositions (non-filtered for family/feature use case)
    let selectedDisposition = _.find( featureDispositionsLov, { operatorCode: selectionState } );
    let lovKey = selectedDisposition.lovKey;

    // Special case for 'M'
    // Add empty entry, indexed by 'M' if family is selected
    if( lovKey === 'M' ) {
        summarySelectionMap.familySelection = selectedDisposition.displayName;
    } else {
        if( _.isUndefined( summarySelectionMap.features ) ) {
            summarySelectionMap.features = '';
        }
        let featureDispositionsSummary = summarySelectionMap.features;
        if( featureDispositionsSummary.length >= 1 ) {
            let featureSeparator = _.find( matrixRuleSubjectDelimitersLov, { lovKey: ',' } );
            featureDispositionsSummary += featureSeparator.displayName + ' ';
        }
        let featureAndDispositionSeparator = _.find( matrixRuleSubjectDelimitersLov, { lovKey: ':' } );
        featureDispositionsSummary += selectedItemDisplayName;
        featureDispositionsSummary += featureAndDispositionSeparator.displayName + ' ';
        featureDispositionsSummary += selectedDisposition.displayName;
        summarySelectionMap.features = featureDispositionsSummary;
    }
};

/**
 * Add trailing whitespace to string if it's not a special character
 * @param {String} inputString Input String
 * @returns {String} The Input String with or without trailing Whitespace
 */
let _addTrailingWhitespaceIfNotSpecialCharacter = ( inputString ) => {
    // Define a regular expression pattern for special characters
    const specialCharPattern = /[!@#$%^&*()_+{}\[\]:;<>,.?~\\/-]/;
    // Check if the string contains special characters
    specialCharPattern.test( inputString );
    if( specialCharPattern.test( inputString ) ) {
        // If special characters are present, return the original string without adding whitespace
        return inputString;
    }
    // If special characters are not present, add trailing whitespace
    return inputString + ' ';
};

/**
 * Process selectionEntry to build Summary String for the family being collapsed
 * @param {Object} familyUid unique UID of the input family being collapsed
 * @param {Object} selectionState selectionState of the selectionNode (family/feature) for the input family
 * @param {Object} selectionNodeUid nodeUid of the selectionNode (family/feature) for the input family
 * @param {String} selectedItemDisplayName displayName of the selectionNode (family/feature) for the input family
 * @param {Object} summarySelectionMap map of selected features and feature dispositions for the input family
 * @param {boolean} isSingleSelect True if Family is single select
 */
let _processSelectionEntryForSummary = ( familyUid, selectionState, selectionNodeUid, selectedItemDisplayName, summarySelectionMap, isSingleSelect ) => {
    // Validate the type of selectionState: if it belongs to featureDisposition operatorCode, process for matrix mode
    let configuratorCtx = appCtxService.getCtx( veConstants.CONFIG_CONTEXT_KEY );
    let featureDispositionOpCodes = [];
    if( !_.isUndefined( configuratorCtx.featureDispositionsLov ) ) {
        featureDispositionOpCodes = _.map( configuratorCtx.featureDispositionsLov, 'operatorCode' );
    }

    if( featureDispositionOpCodes.includes( selectionState ) ) {
        // For MatrixRule in Subject section: build and update a selection map of all featureDispositions
        // indexed by featureDisposition Key
        _updateSummaryFeatureDispositionSelectionMap( selectionState, summarySelectionMap, selectedItemDisplayName,
            configuratorCtx.featureDispositionsLov, configuratorCtx.matrixRuleSubjectDelimitersLov );
    } else {
        // For MatrixRule in Condition section and all other constraint types:
        // build and update the selection map at a constant key to incrementally build a summary string
        if( _.isUndefined( summarySelectionMap[ familyUid ] ) ) {
            summarySelectionMap[ familyUid ] = ''; // initialize with empty string for familyUid
        }

        let selectionNodeSummaryString = '';
        const localeTextBundle = localeService.getLoadedText( 'ConfiguratorExplorerMessages' );
        const pca0OperatorDisplayStrings = JSON.parse( sessionStorage.getItem( pca0Constants.OPERATOR_DISPLAY_STRINGS ) );
        if( selectionState === 1 && familyUid === selectionNodeUid ) {
            selectionNodeSummaryString = _.isUndefined( localeTextBundle.anyTitle ) ? pca0OperatorDisplayStrings.k_variant_optional_family_any_value : localeTextBundle.anyTitle;
        } else if( selectionState === 2 && familyUid === selectionNodeUid ) {
            selectionNodeSummaryString = _.isUndefined( localeTextBundle.noneTitle ) ? pca0OperatorDisplayStrings.k_variant_optional_family_none_value : localeTextBundle.noneTitle;
        } else if( selectionState === 1 ) {
            selectionNodeSummaryString += selectedItemDisplayName;
        } else if( selectionState === 2 ) {
            selectionNodeSummaryString += _addTrailingWhitespaceIfNotSpecialCharacter( pca0OperatorDisplayStrings.k_variant_op_not ) + selectedItemDisplayName;
        }

        let summaryString = summarySelectionMap[ familyUid ];
        if( summaryString.length >= 1 && selectionNodeSummaryString !== '' ) {
            summaryString += ' ';
            if( isSingleSelect ) {
                summaryString += _addTrailingWhitespaceIfNotSpecialCharacter( pca0OperatorDisplayStrings.k_variant_op_or );
            } else {
                summaryString += _addTrailingWhitespaceIfNotSpecialCharacter( pca0OperatorDisplayStrings.k_variant_op_and );
            }
        }
        summaryString += selectionNodeSummaryString;
        summarySelectionMap[ familyUid ] = summaryString;
    }
};

/**
 * Get Summary string for the family being collapsed
 * For MatrixRule in Condition section and all other rules:
 * --- map will contain familyUid as index, and value is a csv list of selected features
 * For MatrixRule in Subject section:
 * --- map will have two keys:
 * ------ familySelection: it contains selected disposition (displayName) for the family, if applicable
 * ------ features: it contains a sub-map with selected features and their dispositions
 * For Summary in Matrix/Subject section, a further processing is needed using delimiters enum provided by Server
 *
 * Summary string is evaluated for the selected feature: this will be appended on family cell uiValue
 * This is needed when collapsing a family for summary and filtering purposes
 * @param {Object} familyUid unique UID of the input family being collapsed
 * @param {Object} summarySelectionMap map of selected features and feature dispositions for the input family
 * @returns {String} formatted string for family Cell
 */
let _getFamilySummaryString = ( familyUid, summarySelectionMap ) => {
    if( !_.isUndefined( summarySelectionMap[ familyUid ] ) ) {
        return summarySelectionMap[ familyUid ];
    }

    // Process Family Summary
    let familySummary = '';

    // For Summary in Matrix/Subject section:
    // format like "M" for family level selection only
    // format like "FeatureA: D, FeatureB: S" for feature-level selections only
    // format like "M {FeatureA: D, FeatureB: S}" for family-level and feature-level selections

    // Process Family-level selection
    if( !_.isUndefined( summarySelectionMap.familySelection ) ) {
        familySummary += summarySelectionMap.familySelection;
    }

    // Process Features selections
    if( !_.isUndefined( summarySelectionMap.features ) && summarySelectionMap.features !== '' ) {
        if( familySummary === '' ) {
            familySummary += summarySelectionMap.features;
        } else {
            let matrixRuleSubjectDelimitersLov = appCtxService.getCtx( veConstants.CONFIG_CONTEXT_KEY ).matrixRuleSubjectDelimitersLov;
            let featureStartsWith = _.find( matrixRuleSubjectDelimitersLov, { lovKey: '{' } );
            let featureEndsWith = _.find( matrixRuleSubjectDelimitersLov, { lovKey: '}' } );
            familySummary += ' ' + featureStartsWith.displayName + summarySelectionMap.features + featureEndsWith.displayName;
        }
    }
    return familySummary;
};

/**
 * Evaluate summary string for selection node belonging to a family being collapsed
 * Summary string is evaluated for the selected feature:
 * -- this will be appended on family cell uiValue
 * This is needed when collapsing a family for summary and filtering purposes
 * @param {Object} mapSelections map of selections for a given Constraint Rules
 * @param {ViewModelTreeNode} viewModelTreeNode family treeNode being collapsed
 * @param {Object} viewModelObjectMap map of VMOs as from soaResponse
 * @returns {String} summary string for the family being collapsed
 */
let _buildFamilySelectionSummary = ( mapSelections, viewModelTreeNode, viewModelObjectMap ) => {
    // Buil selection map
    // This will be used to add features/feature dispositions selected
    let summarySelectionMap = {};

    // We need to ensure iteration order
    // This will avoid flaky failures when validating summary content in ATDD
    Object.keys( mapSelections ).sort().forEach( mapKey => {
        // Validate if selection belongs to the family or its features
        let selectionNode = mapSelections[ mapKey ];
        if( mapKey.indexOf( viewModelTreeNode.uid ) > -1 ) {
            let uniqueNodeUid = selectionNode.nodeUid;
            if( selectionNode.nodeUid === '' && _isSelectionFreeFormOrRangeOrUnconfigured( selectionNode.props ) ) {
                // This has to be done if node have freeForm selection\enumerated range Or node is unconfigured.
                uniqueNodeUid = selectionNode.family !== '' ? selectionNode.family + ':' + selectionNode.valueText :
                    selectionNode.familyNamespace + ':' + selectionNode.familyId + ':' + selectionNode.valueText; // If family is configured Out.
            }

            if( selectionNode.selectionState !== 0 && viewModelTreeNode.uid === uniqueNodeUid /* family selection */ ||
                !_.isUndefined( viewModelTreeNode.childrenUids ) && viewModelTreeNode.childrenUids.includes( uniqueNodeUid ) ) {
                _processSelectionEntryForSummary(
                    viewModelTreeNode.uid, // familyUid
                    selectionNode.selectionState, // selectionState
                    uniqueNodeUid, // selectionNode [unique] Uid
                    viewModelObjectMap[ uniqueNodeUid ].displayName, // selectedItemDisplayName
                    summarySelectionMap, // features/feature dispositions selection map
                    viewModelTreeNode.isSingleSelect
                );
            }
        }
    } );

    return _getFamilySummaryString( viewModelTreeNode.uid, summarySelectionMap );
};

/**
 * Handle Start Edit Mode for the given context
 * @param {String} contextKey editing context
 * @param {Boolean} skipCtxUpdate - true if 'isVariantTableEditing' must not be set on global Ctx.
 */
let _handleEditModeStart = ( contextKey ) => {
    // Set IS_VARIANT_TREE_IN_EDIT_MODE
    appCtxService.updateCtx( pca0Constants.IS_VARIANT_TREE_IN_EDIT_MODE, true );

    // edit button should not be visible in PWA as we are entering in edit mode
    // in SWA by clicking on any of the cell in SWA grid
    exports.setVisibilityOfEditCommandInPWA( false /*visibility*/ );

    // Notify Edit mode is now active.
    // This will allow subscribers to take care of synchronizing own editHandler states
    eventBus.publish( 'Pca0VariabilityTree.editModeActivated', { editingContext: contextKey } );
};

let exports = {};

/**
 * Set the Visibility of Edit command in Primary work area
 * @param {Boolean} visible - true to set the edit command in PWA as visible and false otherwise
 */
export let setVisibilityOfEditCommandInPWA = ( visible ) => {
    // NONE is the context which is used to control the visibility of table/tree table in PWA.
    // We cannot use TABLE_CONTEXT to control the visibility of the edit command as
    // if we set TABLE_CONTEXT['_editing\] to true, this leads to table in edited mode
    // which is not our intension. We just want to hide the edit command without turning
    // the table into edited mode.
    appCtxService.updatePartialCtx( 'NONE[\'_editing\']', !visible );
};

/**
 *  Process the partial error in SOA response if there are any
 * @param {Object} serviceData from SOA response
 */
export let processPartialErrors = ( serviceData ) => {
    var msgObj = {
        name: '',
        msg: '',
        level: 0
    };

    if( serviceData && serviceData.partialErrors ) {
        for( var x = 0; x < serviceData.partialErrors.length; x++ ) {
            for( var y = 0; y < serviceData.partialErrors[ x ].errorValues.length; y++ ) {
                msgObj.msg += serviceData.partialErrors[ x ].errorValues[ y ].message;
                msgObj.msg += '<BR/>';
                msgObj.level = _.max( [ msgObj.level, serviceData.partialErrors[ x ].errorValues[ y ].level ] );
            }
        }

        if( msgObj.level <= 1 ) {
            messagingService.showInfo( msgObj.msg );
        } else {
            messagingService.showError( msgObj.msg );
        }
    }
};

/**
 * Return cache status for revision rule data in context
 * @param {String} contextKey context key name
 * @returns {Boolean} true if Revision Rule data is cached
 */
export let getRevRuleCacheStatusForContext = ( contextKey ) => {
    var context = appCtxService.getCtx( contextKey );
    switch ( contextKey ) {
        case pca0Constants.FSC_CONTEXT:
            if( context.isSearchContext ) {
                return context.isSearchPanelRevRuleDataCached;
            }
            return context.isSettingsPanelRevRuleDataCached;
        default:
            return context.isRevRuleDataCached;
    }
};

/**
 * Get UTC Formatted date with TimeZone
 * @param {Date} dateToFormat - Formal date object to convert
 * @returns {String} return formated date required for TC DB
 */
export let getFormattedDateString = ( dateToFormat ) => {
    const isValidDate = _.isDate( dateToFormat ) && !isNaN( dateToFormat.getTime() );
    return isValidDate ? dateToFormat.getFullYear().toString() + '-' + ( dateToFormat.getMonth() + 1 ).toString().padStart( 2, '0' ) + '-' + dateToFormat.getDate().toString().padStart( 2,
        '0' ) + 'T00:00:00Z' :  '';
};

/**
 * Get date in DD-MMM-YYY format
 * @param {Date} dateToFormat - Formal date object to convert
 * @returns {String} return formated date string as DD-MMM-YYYY
 */
export let getFormattedDateFromUTC = ( dateToFormat ) => {
    let result = '';
    if( dateToFormat && dateToFormat !== '' ) {
        const dateWithoutTimestamp = dateToFormat.replace( /-/g, '\/' ).replace( /T.+/, '' );
        const utcDate = new Date( dateWithoutTimestamp ).toDateString();
        if( utcDate ) {
            const splitString = utcDate.split( ' ' );
            if( splitString[ 1 ] && splitString[ 2 ] && splitString[ 3 ] ) {
                result = splitString[ 2 ] + '-' + splitString[ 1 ] + '-' + splitString[ 3 ];
            }
        }
    }

    return result;
};

/**
 * Verify input date is UTC
 * @param {String} dateString input Date string
 * @returns {Boolean} true if it's UTC date
 */
export let isUTCFormatString = dateString => {
    if( dateString.match( /T00:00:00[+|-|Z]/ ) ) {
        return true;
    }
    return false;
};

/**
 * Helps to call setProperties SOA which update config perspective with provided revision rule
 * @param {String} contextKey To get context information from global CTX
 * @param {String} revRuleUid To set revision rule on perpesctive
 * @returns {Promise} promise
 */
export let updateRevisionRuleOnPerspective = ( contextKey, revRuleUid ) => {
    let deferred = awPromiseService.instance.defer();
    var context = { ..._.get( appCtxService, 'ctx.' + contextKey ) };
    var policyId = policySvc.register( pca0CommonConstants.CFG0CONFIGURATORPERSPECTIVE_POLICY );

    var propName = 'cfg0RevisionRule';
    dmService.setProperties( [ {
        object: context.configPerspective,
        vecNameVal: [ {
            name: propName,
            values: [ revRuleUid ]
        } ]
    } ] ).then( ( response ) => {
        if( policyId ) {
            policySvc.unregister( policyId );
        }

        // Need to update context and applied settings based on SOA response
        // We don't have for now persistent uid from response. Find the perspective
        var updatedPerspective = _.find( response.ServiceData.modelObjects, {
            type: 'Cfg0ConfiguratorPerspective'
        } );
        _.set( context, 'configPerspective', updatedPerspective );
        var appliedRevisionRule = updatedPerspective.props.cfg0RevisionRule;
        /// This is required to fetch variant rules as SOA takes only revision rule name
        const revisionRuleData = response.ServiceData.modelObjects[ appliedRevisionRule.dbValues[ 0 ] ];
        _.set( context, 'configPerspective.revisionRuleDBName', revisionRuleData.props.object_name.dbValues[ 0 ] );
        // Update Revision Rule on context
        _.set( context, 'appliedSettings.configSettings.props.pca0RevisionRule', appliedRevisionRule );
        // Update latest selected revision Rule to prevent SOA call in case same object is getting selected
        _.set( context, 'lastSelectedRevisionRuleUid', revRuleUid );
        appCtxService.updateCtx( contextKey, context );

        let eventData = {
            appliedRevisionRule: appliedRevisionRule,
            contextKey: contextKey
        };
        // Fire events to reload variant expression data and update link
        eventBus.publish( 'Pca0FilterCriteriaSettings.filterCriteriaUpdated', eventData );
        eventBus.publish( 'Pca0FilterCriteriaSettings.refreshRevisionRuleContent', eventData );
        // Variability Explorer -
        // In Advance reuse dialog box if the picker view is open, going back to search panel.
        // In inline authoring mode if revision rule is changed we are resetting the context value.
        exports.resetAdvancedReuseAndInlineAuthoringMode( context );
        deferred.resolve();
    },
    ( error ) => {
        deferred.reject( error );
    } );
    return deferred.promise;
};

/**
 * Get event Data from eventMap
 * @param {Object} eventMap Event map associated with the view model
 * @param {String} eventKey Event subject key that got triggered
 * @returns {Object} EventData mapping to the input event key
 */
export let getEventDataFromEventMap = ( eventMap, eventKey ) => {
    let eventData = eventMap[ eventKey ];
    if( eventData && eventData[ eventKey ] ) {
        eventData = eventData[ eventKey ];
    }
    return eventData;
};

/**
 * This function helps to prepare alternateID for VMO
 * @param {String} parentId uid of parent
 * @param {String} childId uid of child
 * @returns {String} alternateID as 'parentID:child' if parent is defined
 */
export let prepareUniqueId = ( parentId, childId ) => {
    if( parentId !== childId ) {
        return parentId ? parentId + ':' + childId : childId;
    }
    return parentId;
};

/**
 * Post process SOA response and build revision rules map and list
 * @param {Object} soaResponse Response for getRevRulesForConfiguratorContext SOA
 * @returns {Object} Revision Rules map
 */
export let postProcessGetRevisionRulesFromPlatform = ( soaResponse ) => {
    // Handle partial errors
    if( soaResponse.partialErrors || soaResponse.ServiceData && soaResponse.ServiceData.partialErrors ) {
        exports.processPartialErrors( soaResponse.ServiceData );
        return {};
    }

    // Clear
    var revisionRuleUIDs = [];
    let revisionRulesMap = {};

    if( soaResponse && soaResponse.applicableRevisionRules ) {
        revisionRuleUIDs = _.map( soaResponse.applicableRevisionRules, 'uid' );
    }

    // Fetch Model Object for Revision Rules from ServiceData
    for( var idx = 0; idx < revisionRuleUIDs.length; idx++ ) {
        var revRuleUID = revisionRuleUIDs[ idx ];
        var revRuleMO = soaResponse.ServiceData.modelObjects[ revRuleUID ];
        revisionRulesMap[ revRuleUID ] = revRuleMO;
    }
    return revisionRulesMap;
};

/**
 * Util to Programmatically select item in RevisionRule dropdown - given UID
 * @param {UwDataProvider} dataprovider - The data provider
 * @param {Object} revRuleUID - RevisionRule UID to be selected in dropdown
 * @returns {Boolean} true if item is found in dropdown
 */
export let selectRevisionRuleInDropdown = ( dataprovider, revRuleUID ) => {
    var indexOfCurrentRev = dataprovider.viewModelCollection.loadedVMObjects
        .map( ( x ) => {
            return x.uid;
        } ).indexOf( revRuleUID );
    if( indexOfCurrentRev >= 0 ) {
        dataprovider.changeObjectsSelection( indexOfCurrentRev,
            indexOfCurrentRev, true );
        return true;
    }
    return false;
};

/**
 * Util to Programmatically select item in RevisionRule dropdown - given String
 * @param {UwDataProvider} dataprovider - The data provider
 * @param {Object} revRuleDbValue - RevisionRule db Value (english)
 * @returns {Boolean} true if item is found in dropdown
 */
export let selectRevisionRuleDbValueInDropdown = ( dataprovider, revRuleDbValue ) => {
    var indexOfCurrentRev = dataprovider.viewModelCollection.loadedVMObjects
        .map( ( x ) => {
            return x.props.object_name.dbValues[ 0 ];
        } ).indexOf( revRuleDbValue );
    if( indexOfCurrentRev >= 0 ) {
        dataprovider.changeObjectsSelection( indexOfCurrentRev,
            indexOfCurrentRev, true );
        return true;
    }
    return false;
};

/**
 * Return Selection Objects for getVariantExpressionData3 SOA Input
 * Handle the scenario when consumer apps have set selections
 * @param {String} contextKey - Context Name to get specific data
 * @param {Object} subPanelContext - panel subcontext
 * @returns {Object} Selected Objects
 */
export let getSelectedObjectsForSOA = ( contextKey, subPanelContext ) => {
    let context = appCtxService.getCtx( contextKey );
    var allowConsumerAppsToLoadData = _.get( context, 'allowConsumerAppsToLoadData' );
    if( allowConsumerAppsToLoadData ) {
        var selectedObjectsFromConsumerApps = _.get( context, 'selectedObjectsFromConsumerApps' );
        if( selectedObjectsFromConsumerApps ) {
            return selectedObjectsFromConsumerApps;
        }
    }
    if( subPanelContext && subPanelContext.selection ) {
        return subPanelContext.selection;
    }

    // if subPanelContext is undefined, return the selectedObject from ctx ( mselected )
    // In constraints, we do not send subPanelContext. Hence, use mselected
    return appCtxService.getCtx( 'mselected' );
};

/**
 * Return Perspective information for getVariantExpressionData3 SOA Input
 * @param { String } contextKey - To get data related to context string
 * @returns {Object} Perspective Object
 */
export let getConfigPerspective = ( contextKey ) => {
    let context = appCtxService.getCtx( contextKey );
    if( context && context.configPerspective ) {
        return {
            uid: context.configPerspective.uid,
            type: 'Cfg0ConfiguratorPerspective'
        };
    }
    return {
        uid: 'AAAAAAAAAAAAAA',
        type: 'unknownType'
    };
};

/**
 * Create family ExpansionMap
 * Group nodes are not displayed.
 * Display all families and expand only those having variant conditions defined.
 * @param {Array} variabilityNodes - Array variabilityNodes from soaResponse.variabilityTreeData
 * @param {Object} businessObjectToSelectionMap - the selection Map
 * @returns {Object} Families expansion Map
 */
export let getShowFamiliesExpansionMap = ( variabilityNodes, businessObjectToSelectionMap ) => {
    var expansionMap = [];
    var selectionsByFamily = [];

    _.forEach( businessObjectToSelectionMap, ( elemSelections ) => {
        _.forEach( elemSelections, ( selection ) => {
            var familyNode = _.find( selectionsByFamily, { id: selection.family } );
            var nodeUID = selection.nodeUid;
            if( !nodeUID && selection.props && selection.props.isFreeFormSelection && selection.props.isFreeFormSelection[ 0 ] ) {
                nodeUID = selection.family + ':' + selection.valueText;
            }
            if( !familyNode ) {
                familyNode = {
                    id: selection.family,
                    childNodes: [ { id: nodeUID } ]
                };
                selectionsByFamily.push( familyNode );
            } else {
                familyNode.childNodes.push( { id: nodeUID } );
            }
        } );
    } );

    // Get Root
    let variantTreeData = variabilityNodes;
    let rootElement = variantTreeData.filter( treeNode => treeNode.nodeUid === '' );
    assert( rootElement, 'RootElement is missing in the response' );
    let parentNode = rootElement[ 0 ];

    for( var familyIdx = 0; familyIdx < parentNode.childrenUids.length; familyIdx++ ) {
        var familyUID = parentNode.childrenUids[ familyIdx ];
        var familyNode = {
            id: familyUID
        };

        // Look for current selections for the family.
        // in case selections are present, add all child Nodes to the tree (i.e., family node will be expanded)
        var selectionsFound = false;
        _.forEach( businessObjectToSelectionMap, ( elemSelections ) => {
            _.forEach( elemSelections, ( selection ) => {
                if( selection.family === familyUID && _.find( selectionsByFamily, { id: selection.family } ) ) {
                    // Family has selections
                    selectionsFound = true;
                    return false; // this works as break in lodash.
                }
            } );

            if( selectionsFound ) {
                return false; // this works as break in lodash.
            }
        } );

        if( selectionsFound ) {
            familyNode.childNodes = [];
            var family_variabilityData = _.find( variabilityNodes, {
                nodeUid: familyUID
            } );
            _.forEach( family_variabilityData.childrenUids, id => {
                familyNode.childNodes.push( { id: id } );
            } );
        }
        expansionMap.push( familyNode );
    }
    return expansionMap;
};

/**
 * Set uiValue of collapsed/expanded node
 * If family is collapsed, uiValue represents the summary for the family
 * @param {Object} selectionMap - businessObjectToSelectionMap
 * @param {ViewModelTreeNode} viewModelTreeNode treeNode which is collapsed/expanded to set uiValue which will be displayed as summary
 * @param {Object} viewModelObjectMap - From soaResponse (needed to read displayName of features)
 * @param {Array} columnInfos - columnDefinitions for the treeDataProvider containing the viewModelTreeNode
 * @param {Boolean} isBottomGrid - true if Summary is being evaluated for cells in bottom grid: special handling needed for Matrix Rules
 * @returns {String} rowSummary string used for filtering purposes
 */
export let updateViewModelTreeNodeSummary = ( selectionMap, viewModelTreeNode, viewModelObjectMap, columnInfos, isBottomGrid ) => {
    let rowSummary = '';
    Object.entries( selectionMap ).forEach(
        ( [ mapKey /*constraintRule UID*/, mapSelections /*selections indexed by node alternateID*/ ] ) => {
            let selectionDisplayStr = '';

            // [LCS-1020457] NOTE of misalignment:
            // If user quickly selects items one by one in PWA,
            // Our logic might not have the time to fully process SOA response and create columns.
            // This is a risk of misalignment between selectionMap, VMOs and columnInfos.
            // This can cause a key in selectionMap to not be found in columns array
            // Fix: Proceed with summary update only for initialized columns
            // NOTE: eventually the final SOA response is processed without further overlapping
            // and data is displayed correctly
            let columnDef = _.find( columnInfos, { name: mapKey } );

            // Leave unchanged uiValue for property columns: cell won't change value if expanded/collapsed
            if( !_.isUndefined( columnDef ) && !_.isUndefined( viewModelTreeNode.props[ mapKey ] ) ) {
                if( columnDef.isPropertyColumn ) {
                    selectionDisplayStr = viewModelTreeNode.props[ mapKey ].uiValue;
                } else {
                    let isMatrixRuleColumn;
                    if( columnDef.isSplitColumn ) {
                        isMatrixRuleColumn = columnDef.sourceType === veConstants.CFG_OBJECT_TYPES.ABS_MATRIX_RULE;
                    } else {
                        isMatrixRuleColumn = columnDef.props.object_type.parentAbstractClass === veConstants.CFG_OBJECT_TYPES.ABS_MATRIX_RULE;
                    }

                    // If node is expanded, uiValue:
                    // - must be reset "" for:
                    // --- MatrixRule in Condition Section and for all other constraint types in both Subject/Condition sections
                    // - must be set as current featureDisposition string for MatrixRule in Subject Section
                    // If node is collapsed, uiValue:
                    // - must be reset "" for:
                    // --- MatrixRule in Condition Section and for all other constraint types in both Subject/Condition sections
                    // - must be set as current featureDisposition string for MatrixRule in Subject Section
                    if( viewModelTreeNode.isExpanded ) {
                        if( isMatrixRuleColumn && isBottomGrid ) {
                            selectionDisplayStr = viewModelTreeNode.props[ mapKey ].value;
                        } else { selectionDisplayStr = ''; }
                    } else {
                        // Note on values for isExpanded:
                        // - undefined comes from cfx when manually collapsing node
                        // - false value when tree is being loaded recursively
                        selectionDisplayStr = _buildFamilySelectionSummary( mapSelections, viewModelTreeNode, viewModelObjectMap );
                    }
                    rowSummary += selectionDisplayStr + ' ';
                    viewModelTreeNode.props[ mapKey ].uiValue = selectionDisplayStr;
                }
            }
        } );
    return rowSummary;
};

/**
 * Update Summary on all Family nodes
 * @param {UwDataProvider} treeDataProvider - DataProvider to be initialized/loaded
 * @param {Object} selectionMap businessObjectToSelectionMap
 * @param {Object} viewModelObjectMap VMO map
 * @param {Boolean} skipDataProviderUpdate True if DataProvider update action must be skipped
 */
export let updateAllNodesSummary = ( treeDataProvider, selectionMap, viewModelObjectMap, skipDataProviderUpdate ) => {
    let vmos = treeDataProvider.getViewModelCollection().getLoadedViewModelObjects();

    let isBottomGrid = treeDataProvider.name === veConstants.GRID_CONSTANTS.BOTTOM_GRID_CONSTRAINTS_DP;
    vmos.forEach( vmo => {
        if( !vmo.isLeaf && !vmo.isExpanded ) {
            exports.updateViewModelTreeNodeSummary(
                selectionMap, // selectionMap
                vmo, // tree node being collapsed/expanded
                viewModelObjectMap, // VMO map
                treeDataProvider.columnConfig.columns, // column Infos
                isBottomGrid
            );
        }
    } );

    if( !skipDataProviderUpdate ) {
        treeDataProvider.update( vmos, vmos.length );
    }
};

/**
 * Helps to get variabilityNodes from soaResponce
 * @param {Object} soaResponse server response
 * @returns {Object} variabilityNodes
 */
export let getVariabilityNodes = ( soaResponse ) => {
    //  uses variabilityNodes. Hence, the tertiary conditional operator is used below
    if( !soaResponse ) {
        return undefined; //make sure we are not stopping because of null pointer exception
    }
    return soaResponse.variabilityTreeData;
};

/**
 * Close Command Panel if not pinned
 * @param {Object} subPanelContext  command panel context
 */
export let closeToolsAndInfoPanel = ( subPanelContext ) => {
    if( subPanelContext && !subPanelContext.panelPinned ) {
        var eventData = {
            source: 'toolAndInfoPanel'
        };
        eventBus.publish( 'complete', eventData );
    }
};

/**
 * Get list of 'Properties Information' nodes as per SOA response
 * @param {Array} variabilityTreeData Variability Nodes
 * @returns {Array} list of 'Properties Information' node UIDs
 */
export let getPropertiesInformationUIDs = ( variabilityTreeData ) => {
    let propUIDs = [];
    let propInfoNode = _.find( variabilityTreeData, { nodeUid: veConstants.GRID_CONSTANTS.CONSTRAINTS_PROP_INFO_NODE_UID } );
    if( !_.isUndefined( propInfoNode ) && !_.isUndefined( propInfoNode.childrenUids ) ) {
        propUIDs = [ ...propInfoNode.childrenUids ];
    }
    return propUIDs;
};

/**
 * Post save action: update dirty flag on VMOs for which update is successful.
 * @param {UwDataProvider} treeDataProvider - tree data provider
 * @param {Object} businessObjectToSelectionMap - updated Selection Map
 * @param {Object} unsavedColumns - list of columns that were not saved due to partial errors
 */
export let updateDirtyVMOs = ( treeDataProvider, businessObjectToSelectionMap, unsavedColumns ) => {
    let vmos = treeDataProvider.getViewModelCollection().getLoadedViewModelObjects();

    // Filter columns that have been successfully saved.
    // - Filter is taking in input all selectionMap keys (including those that were not Save SOA input)
    // - Filter-out the unsaved columns
    // - Reset dirty flags if applicable
    let allSelectedObjects = Object.keys( businessObjectToSelectionMap );
    let savedObjects = allSelectedObjects.filter( x => !unsavedColumns.includes( x ) );

    for( var vmoIndex = 0; vmoIndex < vmos.length; vmoIndex++ ) {
        for( var objIndex = 0; objIndex < savedObjects.length; objIndex++ ) {
            if( vmos[ vmoIndex ] && vmos[ vmoIndex ].props[ savedObjects[ objIndex ] ] && vmos[ vmoIndex ].props[ savedObjects[ objIndex ] ].dirty ) {
                vmos[ vmoIndex ].props[ savedObjects[ objIndex ] ].dirty = false;
                vmos[ vmoIndex ].props[ savedObjects[ objIndex ] ].valueUpdated = false;
                vmos[ vmoIndex ].props[ savedObjects[ objIndex ] ].displayValueUpdated = false;
                vmos[ vmoIndex ].props[ savedObjects[ objIndex ] ].originalValue = vmos[ vmoIndex ].props[ savedObjects[ objIndex ] ].dbValue[ 0 ];
            }
        }
    }
    treeDataProvider.update( vmos );
};

/**
 * Process Service Data from Save SOA response
 * Return list of unsaved columns for further processing.
 * @param {Object} serviceData - service Data
 * @returns {Array} list of objects that were not saved due to partial errors.
 */
export let getListOfUnsavedColumns = ( serviceData ) => {
    let unsavedObjects = [];

    if( serviceData && serviceData.partialErrors ) {
        unsavedObjects = serviceData.partialErrors.map( error => error.uid );
    }

    return unsavedObjects;
};

/**
 * Create ViewModelProperty for ViewModelTreeNode property map
 * calling uwPropertyService.createViewModelProperty (propertyName, propertyDisplayName, dataType, dbValue, displayValuesIn )
 * @param {String} propertyName - the name/id of the property (Column - for VCA: designElement, for VCV: variant rule)
 * @param {String} parentUid - the name/id of the parent VMO
 * @param {String} propertyValue - Value for the property
 * @param {Object} props - additional properties from attached ViewModel object (from SOA response)
 * @return {ViewModelProperty} A new instance of this class.
 */
export let getViewModelProperty = ( propertyName, parentUid, propertyValue, props ) => {
    // Create VM Property and initialize additional properties needed
    let vmProp = uwPropertyService.createViewModelProperty( propertyName, propertyName,
        'STRING', [ propertyValue ], [ propertyValue ] );

    // Initialize properties for the ViewModelProperty that were not created by uwPropertyService.createViewModelProperty
    vmProp.propertyDescriptor = {
        displayName: propertyName
    };
    vmProp.name = propertyName;
    vmProp.value = propertyValue; // re-definition (uwPropertyService.createViewModelProperty creates array)
    vmProp.originalValue = propertyValue;
    vmProp.parentUid = parentUid;
    vmProp.props = props;
    return vmProp;
};

/**
 * Post processing of validateProductConfigurations3 SOA - for successful SOA response
 * @param {Object} validationSoaResponse - Validation SOA response
 * @param {Object} vmVariabilityProps - VM atomic data
 * @param {Object} validationProps - Validation Properties container
 * @param {String} currentView - tells us in which view we are. This is needed to give appropriate message popup
 * @param {Object} validationFlags - flag for validation state
 * @returns {Object} updated Validation Properties container
 */
export let postProcessValidateProductConfigurations = ( validationSoaResponse, vmVariabilityProps, validationProps, currentView, validationFlags ) => {
    let variabilityPropFromAtomicData = vmVariabilityProps.getValue ? vmVariabilityProps.getValue() : vmVariabilityProps.getAtomicData();

    var variabilityProps = { ...variabilityPropFromAtomicData };

    var localeTextBundle = localeService.getLoadedText( 'ConfiguratorMessages' );

    // Initialize Validation Map if needed
    if( _.isUndefined( validationProps.columnToValidationMap ) ) {
        validationProps.columnToValidationMap = {};
    }

    // Initial vs Column Validation
    if( !_.isUndefined( validationProps.columnValidation ) ) {
        _postProcessColumnValidation( validationProps.columnValidation, validationSoaResponse, validationProps, variabilityProps, localeTextBundle, currentView );
    } else {
        _postProcessInitialValidation( validationSoaResponse, validationProps, variabilityProps, localeTextBundle, currentView, validationFlags );
    }
    return validationProps;
};

/**
 * Set isLeaf property on view model tree node
 * In case of Variability explorer the column properties are listed in UiConfigCots file and are fetched by "getTableViewModelProperties" SOA
 * This SOA is invoked from framework code ( treeTableDataService.js ) and it assumes node not to have any properties.
 * @param {Object} node - Node from soaResponse/gridData variability Nodes
 * @param {ViewModelTreeNode} vmTreeNode - View Model Tree node created for node
 */
export let setIsLeafProperty = ( node, vmTreeNode ) => {
    // In Variability explorer a node is a Leaf if "isLeaf" property is populated in SOA response
    if( node.props && node.props.isLeaf && node.props.isLeaf.length > 0 ) {
        vmTreeNode.isLeaf = node.props.isLeaf[ 0 ] === 'true';
    }
};

/**
 * Validate if nodeUID is part of 'Properties Information' subset of Constraints Grid Editor
 * @param {String} nodeUid node UID
 * @param {propInfoUIDs} propInfoUIDs additional list of 'Properties Information' nodeUIDs
 * @returns {Boolean} true if node UID is part of 'Properties Information' subset of Constraints Grid Editor
 */
export let isConstraintsEditorPropInfoNodeUid = ( nodeUid, propInfoUIDs ) => {
    let propInfoNodesSubset = [ veConstants.GRID_CONSTANTS.CONSTRAINTS_PROP_INFO_NODE_UID ];
    if( !_.isUndefined( propInfoUIDs ) && propInfoUIDs instanceof Array && propInfoUIDs.length !== 0 ) {
        propInfoNodesSubset = [ ...propInfoNodesSubset, ...propInfoUIDs ];
    }
    return propInfoNodesSubset.includes( nodeUid );
};

/**
 * Validate if ViewModelTreeNode is part of 'Properties Information' subset of Constraints Grid Editor
 * @param {ViewModelTreeNode} vmTreeNode input ViewModel Tree Node
 * @returns {Boolean} true if node is part of 'Properties Information' subset of Constraints Grid Editor
 */
export let isConstraintsEditorPropInfoNode = ( vmTreeNode ) => {
    return vmTreeNode.nodeUid === veConstants.GRID_CONSTANTS.CONSTRAINTS_PROP_INFO_NODE_UID ||
        vmTreeNode.parentUID === veConstants.GRID_CONSTANTS.CONSTRAINTS_PROP_INFO_NODE_UID;
};

/**
 * Validate if family is enumerated
 * @param {Object} parentObject - parent object
 * @returns {Boolean} true/false if family is enumerated
 */
export let isEnumeratedFamily = parentObject => {
    if( parentObject.props && parentObject.props.cfg0ValueDataType ) {
        let valueType = parentObject.props.cfg0ValueDataType[ 0 ];
        return [ 'Integer', 'Floating Point', 'Date' ].includes( valueType );
    }
};

/**
 * Validate if object is FreeForm
 * @param {Object} vmo View Model object
 * @returns {Boolean} true if VMO is Free Form
 */
export let isObjectFreeForm = ( vmo ) => {
    return vmo.props && vmo.props.isFreeForm && vmo.props.isFreeForm[ 0 ] === 'true';
};

/**
 * Get properties FreeForm/Enumerated for parent object and set properties on node VMO
 * @param {String} parentNodeUid parentNode UID
 * @param {Object} parentObject parent VMO
 * @param {Object} viewModelObject node VMO
 * @returns {Object} container of booleans for parent FreeForm/Enumerated properties
 */
export let validateFreeFormAndEnumeratedParentVMO = ( parentNodeUid, parentObject, viewModelObject ) => {
    let isParentFreeForm = false;
    let isParentEnumerated = false;
    if( parentNodeUid !== '' && !exports.isConstraintsEditorPropInfoNodeUid( parentNodeUid ) ) {
        assert( parentObject, 'Parent Node is missing in the response' );
        isParentFreeForm = exports.isObjectFreeForm( parentObject );
        isParentEnumerated = exports.isEnumeratedFamily( parentObject ) && !isParentFreeForm;
        if( isParentFreeForm && parentObject.props.cfg0ValueDataType && parentObject.props.cfg0ValueDataType[ 0 ] === 'Date' && viewModelObject ) {
            _formatFreeFormDateDisplayName( viewModelObject );
        } else if( isParentEnumerated && viewModelObject ) {
            /**
             * This block is called for enumerated feature to get UI name set in cfg0DisplayNames for respective cfg0Ids
             */
            const ids = parentObject.props.cfg0ChildrenIDs;
            const displayNames = parentObject.props.cfg0ChildrenDisplayNames;
            let serverDisplayName = viewModelObject.displayName;
            viewModelObject.displayName = pca0EnumeratedFeatureService.getDisplayNamesForEnumeratedFeature( serverDisplayName, ids, displayNames );
        }
    }
    return { isParentFreeForm, isParentEnumerated };
};

/**
 * Get the instance of the Locale Resource
 * @param {String} resourceName Name of resource (json file).
 * @return {Object} The instance of locale resource if found, null otherwise.
 */
export let getLocaleTextBundle = resourceName => {
    var localeTextBundle = localeService.getLoadedText( resourceName );
    if( localeTextBundle ) {
        return localeTextBundle;
    }
    return null;
};

/**
 * Get URL for type Icon
 * @param {String} contextKey - the Context Key
 * @param {Object} viewModelObject - View Model Object
 * @param {Object} node - Node from soaResponse variability Nodes
 * @param {Number} levelNdx vmo levelNdx in the tree
 * @param {Boolean} isParentFreeFormOrEnumerated - true if parent is either Free Form or Enumerated
 * @param {Boolean} isPropInfoNode - true if node is a 'Properties Information' node
 * @return {String} icon URL
 */
export let getIconURL = function( contextKey, viewModelObject, node, levelNdx, isParentFreeFormOrEnumerated, isPropInfoNode ) {
    let iconURL = iconSvc.getTypeIconURL( viewModelObject.sourceType );
    if( _.isUndefined( iconURL ) || _.isNull( iconURL ) ) {
        var isUnconfigured = node.props && node.props.isUnconfigured && node.props.isUnconfigured[ 0 ];
        if( isUnconfigured ) {
            // Keep default icon for unconfigured/unknown objects not included in below statements.
            iconURL = '';
            let objectType = exports.getUnconfiguredTypeForGrid( levelNdx, contextKey );
            if( !_.isUndefined( objectType ) ) {
                const localeTextBundle = localeService.getLoadedText( 'ConfiguratorCommonMessages' );
                let imageBasePath = getBaseUrlPath() + '/image/';
                if( objectType === localeTextBundle.familyLowerCase ) {
                    iconURL = imageBasePath + pca0CommonConstants.UNCONFIGURED_OBJECT_ICONS.UNCONFIGURED_TYPE_FAMILY;
                } else if( objectType === localeTextBundle.featureLowerCase ) {
                    iconURL = imageBasePath + pca0CommonConstants.UNCONFIGURED_OBJECT_ICONS.UNCONFIGURED_TYPE_FEATURE;
                }
            }
        } else if( isParentFreeFormOrEnumerated ) {
            // Force "feature" icon for Free Form and Enumerated features
            iconURL = iconSvc.getTypeIconURL( pca0Constants.CFG_OBJECT_TYPES.TYPE_LITERAL_FEATURE );
        } else if( isPropInfoNode ) {
            // Force no image for 'Properties Information' nodes
            iconURL = '';
        } else {
            // Display image if source type is not defined and if not free family.
            iconURL = iconSvc.getTypeIconURL( pca0Constants.CFG_OBJECT_TYPES.TYPE_MISSING );
        }
    }
    return iconURL;
};

/**
 * Generate Random Number
 * @returns {String} generated Random number, in String format
 */
export let getUniqueID = () => {
    return Math.floor( ( 1 + Math.random() ) * 0x10000 ).toString( 16 ).substring( 1 ) +
        Math.floor( ( 1 + Math.random() ) * 0x10000 ).toString( 16 ).substring( 1 );
};

/**
 * Get Original Business Object Key given Split Column ID/Key
 * @param {String} splitColumnKey Split Column ID/Key
 * @returns {String} bo ID/Key
 */
export let getOriginalColumnKeyFromSplitColumnKey = splitColumnKey => {
    let indx = splitColumnKey.indexOf( pca0Constants.SPLIT_COLUMN_DELIMITER );
    if( indx > -1 ) {
        return splitColumnKey.slice( 0, indx );
    }
    return splitColumnKey;
};

/**
 * Helps to check criteria with sourceString
 * @param {String} sourceStr - Src string to check with filter
 * @param {String} filter - string to check
 * @param {String} criteria - criteria selected to filter data
 * @param {String} dataType - Data Type of the data
 * @returns {Boolean} - true if matched with criteria else false
 */
export let isFilterCriteriaSatisfied = function( sourceStr, filter, criteria, dataType ) {
    let dataStr = sourceStr.toLowerCase();
    let filterStr = Array.isArray( filter ) ? filter[0].toLowerCase() : filter.toLowerCase();
    switch ( criteria ) {
        case 'contains':
            return dataStr.includes( filterStr );
        case 'notContains':
            return !dataStr.includes( filterStr );
        case 'startsWith':
            return dataStr.startsWith( filterStr );
        case 'endsWith':
            return dataStr.endsWith( filterStr );
        case 'equals':
            return dataStr === filterStr;
        case 'notEquals':
            return dataStr !== filterStr;
        case 'lt':
            return Number( dataStr ) <= Number( filterStr );
        case 'gt':
            return Number( dataStr ) >= Number( filterStr );
        case 'range': {
            if ( !Array.isArray( filter ) || filter.length !== 2 ) {
                return false;
            }
            const [ fromStr, toStr ] = filter;
            let fromValue;
            let toValue;
            let filterValue;

            if ( dataType === 'Date' ) {
                fromValue = new Date( fromStr );
                toValue = new Date( toStr );
                filterValue = new Date( sourceStr );
            } else if ( dataType === 'Integer' ) {
                fromValue = Number( fromStr );
                toValue = Number( toStr );
                filterValue = Number( sourceStr );
            } else {
                return false;
            }
            return filterValue >= fromValue && filterValue <= toValue;
        }
        default:
            return 0;
    }
};

/**
 * For Auto Edit mode only
 * Handle Edit Mode activation synchronization between VariantTable in Configurator and PWA
 * Validate if table can be edited
 * 1) If Table is already in Edit Mode: edits can be performed
 * 2) If Context has no AutoEdit option set: edits cannot be performed
 * 3) If Table in PWA is not editing:
 * - edits can be perfomed AND
 * - Edit Mode is activated:
 * --- for all editors except Matrix mode OR
 * --- for Matrix Grid Editor (Direct Edit), when Autosave is OFF
 * 4) If Table in PWA is editing AND we are in Matrix Grid Editor:
 * --- call LeaveConfirmation to stop edit in PWA (edits cannot be performed until leaveConfirmation resolves)
 * 5) For all other scenarios, edits cannot be performed
 * @param {String} contextKey editing context
 * @param {Boolean} isSnOMatrixGridEditor true if Variant Table is authoring Matrix Rules
 * @param {Boolean} isManualStartEdit true if Start Edit button was pressed by the user
 * @return {Boolean} Status for allowed (true) vs. disabled (false) edits in Variant Table
 */
export let handleEditModeSync = ( contextKey, isSnOMatrixGridEditor ) => {
    let isVariantTableEditing = appCtxService.getCtx( pca0Constants.IS_VARIANT_TREE_IN_EDIT_MODE );

    // Table is already in Edit Mode: edits can be performed
    if( isVariantTableEditing ) {
        return true;
    }

    let context = appCtxService.getCtx( contextKey );

    // Context has no AutoEdit option set: edits cannot be performed
    if( !context.autoEditMode ) {
        return false;
    }

    // NOTE about Matrix Mode DIRECT EDIT:
    // We are in the 'DirectEdit' scenario: edit mode is not started manually (i.e. pressing 'Edit' command)
    // I.E. user has clicked on cell in top grid OR double-clicked on cells in bottom grid
    let isAutoSaveOn = appCtxService.getCtx( 'autoSave.dbValue' );

    // If Table in PWA is not editing:
    // - edits can be performed
    // - Edit Mode is activated:
    // --- for all editors except Matrix mode OR
    // --- for Matrix Grid Editor (Direct Edit), when Autosave is OFF:
    // --- (if we are editing through DirectEdit when Autosave is enabled,we do not need to declare Variant Table in Edit mode)
    let tableContext = appCtxService.getCtx( pca0Constants.TABLE_CONTEXT );
    if( !tableContext || tableContext._editing === false ) {
        if( !isSnOMatrixGridEditor || !isAutoSaveOn ) {
            _handleEditModeStart( contextKey );
        }
        return true;
    }

    // If table in PWA is Editing and we are attempting to edit in Matrix Grid Editor
    // we need to call leaveConfirmation on active handler
    // before proceeding with any edits (edits cannot be performed until leaveConfirmation resolves)
    if( isSnOMatrixGridEditor ) {
        editHandlerService.leaveConfirmation();
    }
    return false;
};

/**
 * Get unconfigured VMO Type for Grid
 * Based on input contextKey, process if input VMO is of family or feature type.
 * -- VCA scenario: family at levelNdx:0, feature at levelNdx:1
 * -- Constraints Grid Editor scenario: family at levelNdx:1, feature at levelNdx:2
 * No other Contexts or object-levelNdx lebels are evaluated: undefined is returned
 * @param {Number} levelNdx vmo levelNdx in the tree
 * @param {String} contextKey context Key
 * @returns {String} tooltip for the unconfigured input VMO
 */
export let getUnconfiguredTypeForGrid = ( levelNdx, contextKey ) => {
    const localeTextBundle = localeService.getLoadedText( 'ConfiguratorCommonMessages' );
    let objectType;
    switch ( contextKey ) {
        case veConstants.CONFIG_CONTEXT_KEY:
            if( levelNdx === 1 ) {
                objectType = localeTextBundle.familyLowerCase;
            } else if( levelNdx === 2 ) {
                objectType = localeTextBundle.featureLowerCase;
            } else { return undefined; }
            break;
        case pca0Constants.VCA_CONTEXT:
            if( levelNdx === 0 ) {
                objectType = localeTextBundle.familyLowerCase;
            } else if( levelNdx === 1 ) {
                objectType = localeTextBundle.featureLowerCase;
            } else { return undefined; }
            break;
        default:
            return undefined;
    }
    return objectType;
};

/**
 * Get Tooltip for unconfigured VMO indicator for Grid
 * Based on input contextKey, process if input VMO is of family or feature type.
 * Note: we have no hierarchy information (no variabilityData available)
 * -- VCA scenario: family at levelNdx:0, feature at levelNdx:1
 * -- Constraints Grid Editor scenario: family at levelNdx:1, feature at levelNdx:2
 * No other Contexts or object-levelNdx lebels are evaluated: an empty string is returned.
 * @param {Number} levelNdx vmo levelNdx in the tree
 * @param {String} contextKey context Key
 * @returns {String} tooltip for the unconfigured input VMO
 */
export let getUnconfiguredIndicatorTooltipForGrid = ( levelNdx, contextKey ) => {
    let objectType = exports.getUnconfiguredTypeForGrid( levelNdx, contextKey );
    if( _.isUndefined( objectType ) ) {
        return '';
    }
    const localeTextBundle = localeService.getLoadedText( 'ConfiguratorCommonMessages' );
    switch ( objectType ) {
        case localeTextBundle.familyLowerCase:
            return localeTextBundle.unconfiguredFamilyTooltip;
        case localeTextBundle.featureLowerCase:
            return localeTextBundle.unconfiguredFeatureTooltip;
        default:
            return '';
    }
};

/**
 * Verify if a column contains edits (any non-zero selection) in given selectionMap
 * @param {String} columnUID UID of the column
 * @param {Object} selectionMap selection map to analyze
 * @returns {Boolean} true if column has edits in input map
 */
export let isColumnWithEdits = ( columnUID, selectionMap ) => {
    if( !columnUID || !selectionMap || _.isEmpty( selectionMap[ columnUID ] ) ) {
        return false; // no edits were found
    }
    let editsFound = _.filter( Object.values( selectionMap[ columnUID ] ), selectionObject => {
        return selectionObject.selectionState !== 0;
    } );
    return editsFound.length > 0;
};

/**
 * Validate if input Hierarchy/sourceType array belongs to Family type
 * @param {Array} sourceTypeHierarchy String Array containing object hierarchy
 * @returns {Boolean} true if hierarchy matches family type
 */
export let isFamilyType = sourceTypeHierarchy => {
    return !sourceTypeHierarchy.includes( pca0Constants.CFG_OBJECT_TYPES.ABS_FEATURE ) &&
        pca0Constants.CFG_FAMILY_TYPES.some( ( val ) => sourceTypeHierarchy.includes( val ) );
};

/**
 * This method updates the completeness status and the violations on the config modules
 * @param {Object} eventData containing completenessStatus - The completeness status needed to be set
 * @param {Object} treeDataProvider - The treeDataProvider to update
 * */
export let updateCompletenessStatusAndViolations = ( eventData, treeDataProvider ) => {
    // We don't want to show the completeness status icons in module hierarchy grid when switching to guided mode/manual mode
    let context = appCtxService.getCtx( pca0Constants.FSC_CONTEXT );
    if( !_.isUndefined( context.switchingToGuidedMode ) ) {
        return;
    }

    let viewModelCollection = treeDataProvider.getViewModelCollection();
    let viewModelObjects = viewModelCollection.getLoadedViewModelObjects();
    let validationStateList = treeDataProvider.topTreeNode.children;
    if( _.get( eventData, 'CompletenessStatus.criteriaStatus.0' ) === 'InValid' ) {
        validationStateList.forEach( vmo => {
            vmo.validationStateIcon = '';
        } );
        //mark every node from affected nodes as invalid as well
        if( eventData.CompletenessStatus.affectedNodes ) {
            eventData.CompletenessStatus.affectedNodes.forEach( invalidChildModule => {
                if( invalidChildModule !== '' ) {
                    let moduleUid = invalidChildModule.split( ':' ).reverse().join( ':' );
                    let vmo = _.find( validationStateList, { alternateID: moduleUid } );
                    if( vmo ) {
                        vmo.validationStateIcon = 'indicatorError'; //ModuleInvalid
                    }
                } else {
                    let vmo = validationStateList[0];
                    if( vmo ) {
                        vmo.validationStateIcon = 'indicatorError'; //ModuleInvalid
                    }
                }
            } );
        }
    } else if( eventData.CompletenessStatus.criteriaStatus && eventData.CompletenessStatus.criteriaStatus[ 0 ] === 'ValidAndComplete' ) {
        validationStateList.forEach( vmo => {
            vmo.validationStateIcon = 'indicatorStatusComplete'; //ModuleComplete
        } );
    } else {
        //this should always be set, if not for depth >3 which is the only case we get here, it may be a server issue
        let incompleteModulesInfoString = eventData.CompletenessStatus.configurationForProductHierarchy ? eventData.CompletenessStatus.configurationForProductHierarchy[ 0 ] : '';
        if( _.isEmpty( incompleteModulesInfoString ) ) {
            return;
        }
        //only clear the statuses if on the parent module, not for a child module
        let selection = treeDataProvider.selectionModel.getSelection();
        let vmoIndx = viewModelCollection.findViewModelObjectById( selection[ 0 ] );
        if( vmoIndx === 0 ) {
            validationStateList.forEach( vmo => {
                vmo.validationStateIcon = '';
            } );
        }
        let incompleteModulesInfo = JSON.parse( incompleteModulesInfoString );
        const configModulesKeys = Object.keys( incompleteModulesInfo.configurationForProductHierarchy );

        configModulesKeys.map( id => {
            let altUid = id.split( ':' ).reverse().join( ':' );
            let vmo = _.find( validationStateList, { alternateID: altUid } );
            if( vmo ) {
                if( !incompleteModulesInfo.configurationForProductHierarchy[ id ].isComplete ) {
                    //there is a difference in module being incomplete itself and module being complete but one of the children
                    //is incomplete and only due to that the module has to be marked incomplete
                    //in the server response the difference is if the incompleteModulesInfo.configurationForProductHierarchy[ id ]
                    //has no incompleteFamilies node (but has an incompleteChildModules one)
                    if( !incompleteModulesInfo.configurationForProductHierarchy[ id ].incompleteFamilies ) {
                        vmo.validationStateIcon = 'indicatorPartiallyComplete'; //ChildModuleIncomplete
                    } else {
                        vmo.validationStateIcon = 'indicatorNeedsAttention'; //ModuleIncomplete
                    }
                } else {
                    vmo.validationStateIcon = 'indicatorStatusComplete'; //ModuleComplete
                }
            }
        } );
    }

    //set the updated vmos on the dp for the currently visible rows
    treeDataProvider.update( viewModelObjects );
};

/**
 * This method clears the completeness status regardless of collapsed status and updates the data provider
 * @param {String} treeDataProvider - The treeDataProvider
 * */
export let clearCompletenessStatusesOnModules = ( treeDataProvider ) => {
    let viewModelCollection = treeDataProvider.getViewModelCollection();
    let viewModelObjects = viewModelCollection.getLoadedViewModelObjects();
    let validationStateList = treeDataProvider.topTreeNode.children;
    let didClear = false;
    //use the complete tree vmos if passed in in order to clear collapsed nodes as well
    if( validationStateList ) {
        validationStateList.forEach( vmo => {
            if( vmo.validationStateIcon !== '' ) {
                vmo.validationStateIcon = '';
                didClear = true;
            }
        } );
    }
    //do not update dp unnecessarily (if this is hit in the process of reloading the tree, it can cause issues in framework's code)
    if( didClear ) {
        treeDataProvider.update( viewModelObjects );
    }
};

/**
 * Init actions for Pca0Legend component
 * @param {Object} subPanelContext sub context passed to Pca0Legend component
 */
export let initLegend = subPanelContext => {
    // For Matrix scenario: set 'legendContent' attribute for legend parent component
    if( subPanelContext.legendType === 'MatrixLOVLegend' ) {
        let matrixLovLegend = document.getElementById( 'matrixLovLegend' );
        if( !_.isNull( matrixLovLegend ) ) {
            matrixLovLegend.setAttribute( 'legendContent', subPanelContext.legendContent );
        }
    }
};

/**
 * Get localized strings from server
 */
export let getLocalizedOperatorStrings = async() => {
    const pca0OperatorDisplayStrings = sessionStorage.getItem( pca0Constants.OPERATOR_DISPLAY_STRINGS );
    if( !pca0OperatorDisplayStrings ) {
        const soaInput = {
            info: [
                'k_variant_op_and',
                'k_variant_op_or',
                'k_variant_op_not',
                'k_variant_op_is_equal',
                'k_variant_op_not_equal',
                'k_variant_op_gt',
                'k_variant_op_lt',
                'k_variant_op_gt_eq',
                'k_variant_op_lt_eq',
                'k_variant_optional_family_any_value',
                'k_variant_optional_family_none_value',
                'k_true',
                'k_false'
            ]
        };
        const response = await soaSvc.postUnchecked( 'Core-2008-06-Session', 'getDisplayStrings', soaInput );
        const displayStringsObj = response.output;
        let pca0OperatorDisplayStrings = {};
        if( displayStringsObj ) {
            displayStringsObj.forEach( ( element ) => {
                pca0OperatorDisplayStrings[ element.key ] = element.value;
            } );
        }
        sessionStorage.setItem( pca0Constants.OPERATOR_DISPLAY_STRINGS, JSON.stringify( pca0OperatorDisplayStrings ) );
    }
};

/**
 * Function to get a list of non-gridable expressions from the selected expressions.
 * Non gridable expressions are those which cannot be represented in the grid.
 * For example: Consider the formula on VariantRule : DF1 = F1 & DF1 = F2
 * where DF1 is a single-select family. Consider that the above formula is authored on VariantRule using some platform API
 * ( because today there is no way in AW UI to author formula on VariantRule. Grid is the only way ). The relationship between
 * the features within the single-select family is "OR". There is no way in grid to represent DF1 = F1 & DF1 = F2.
 * Such expressions which cannot be represented in the grid are called non-gridable expression. For such expressions, platform
 * server sends empty grid but with the formula populated.
 * @param {Object} selectedExpressions - The selected expressions to check.
 * @returns {Object} An object containing a flag indicating if a non-gridable expression was found and a list of non-gridable expressions.
 */
export let getNonGridableExpressionList = ( selectedExpressions ) => {
    // Initialize a list to hold the non-gridable expressions.
    const nonGridableExpressionsList = [];

    // Iterate over each selected expression.
    for( const objectUid in selectedExpressions ) {
        // Get the current expression.
        const [ currentExpression ] = selectedExpressions[ objectUid ];

        // Check if the formula of the current expression is not empty and either the configExpressionSet of the current expression is empty
        // or the first configExpressionSection of the configExpressionSet of the current expression is empty.
        const formula = _.get( currentExpression, 'formula' );
        const configExpressionSet = _.get( currentExpression, 'configExpressionSet', [] );
        const configExpressionSections = _.get( configExpressionSet, '[0].configExpressionSections', [] );

        if( formula && ( _.isEmpty( configExpressionSet ) || _.isEmpty( configExpressionSections ) ) ) {
            // If the current expression is non-gridable, add it to the list of non-gridable expressions.
            nonGridableExpressionsList.push( objectUid );
        }
    }

    // Return the flag and the list of non-gridable expressions.
    return nonGridableExpressionsList;
};

/**
 * Function to show notification messages for non-gridable expressions if applicable.
 * @param {Array} nonGridableExpressionsList - List of non-gridable expressions.
 * @param {Object} viewModelObjectMap - Map of view model objects.
 */
let showNotificationMessageForNonGridableExpressionsIfApplicable = ( nonGridableExpressionsList, viewModelObjectMap ) => {
    // Initialize an array to hold the display names of non-gridable expressions.
    let nonGridableExpressionsDisplayName = [];

    // Iterate over each non-gridable expression.
    for( let nonGridableExpression of nonGridableExpressionsList ) {
        // Get the display name of the current non-gridable expression from the view model object map.
        let displayName = viewModelObjectMap && _.get( viewModelObjectMap[ nonGridableExpression ], 'displayName' );

        // If the display name exists, push it to the array.
        if( displayName ) {
            nonGridableExpressionsDisplayName.push( displayName );
        }
    }

    // If the array of display names is not empty, show an info message with the display names.
    if( !_.isEmpty( nonGridableExpressionsDisplayName ) ) {
        let message = localeTextBundle.nonGridableExpression.replace( '{0}', nonGridableExpressionsDisplayName.join( ', ' ) );
        messagingService.showInfo( message );
    }
    // If the array of display names is empty, show a generic info message.
    else {
        messagingService.showInfo( localeTextBundle.nonGridableExpressionGeneric );
    }
};

/**
 * This function toggles the boolean property received
 * @param {Boolean} booleanProp - boolean received in parameter
 * @return {Boolean} toggled boolean property
 */
export let toggleBooleanProperty = ( booleanProp ) => {
    return !booleanProp;
};

/**
 * This function returns the input value as is.
 * @param {any} value - The value to be returned.
 * @returns {any} The input value.
 */
export let echoInput = value => {
    return value;
};

/**
 * Variability Explorer scenario -
 * In Advance reuse dialog box if the picker view is open, going back to search panel.
 * In inline authoring mode if revision rule is changed we are resetting the context value.
 * @param {Object} context sub context passed to Pca0Legend component
 */
export let resetAdvancedReuseAndInlineAuthoringMode = context => {
    if( context.advancedReusePickerMode ) {
        eventBus.publish( 'Pca0AdvancedReuse.resetContext' );
    }
    if( _.get( context, 'inlineAuthoringContext.isInlineAuthoringMode' ) ) {
        eventBus.publish( 'pca0InlineAuthoringHandler.resetInlineDataCache' );
    }
};

/**
 * Reads urlAttributes if it has 'showTextMode' then returns values set in preference PCA_vcv_layout_settings or values provided by settings panel
 * else undefined
 * @param {Object} settingsData - when user comes from settings panel.
 * @returns {Object} layout settings required for text mode.
 */
export const vcvViewSettings = ( settingsData ) => {
    if( _.isUndefined( appCtxService.getCtx( 'state' ).urlAttributes.showTextMode ) ) {
        return;
    }

    let viewSettings = {
        borderType: 'none',
        showIndicatorText: false,
        featureWidth: 'small',
        showMultiFeatureCol: false,
        showSeparator: false,
        showTextUI: false,
        showGroupAsTab: false
    };
    if( !settingsData ) {
        const preferences = appCtxService.getCtx( 'preferences' );
        let vcvSettings = _.get( preferences, 'PCA_vcv_layout_settings' );
        for( const key in vcvSettings ) {
            const prefStrings = vcvSettings[ key ].split( ':' );
            if( prefStrings.length === 2 ) {
                if( prefStrings[ 1 ] === 'undefined' || prefStrings[ 1 ] === 'false' ) {
                    viewSettings[ prefStrings[ 0 ] ] = false;
                } else {
                    viewSettings[ prefStrings[ 0 ] ] = prefStrings[ 1 ] === 'true' ? true : prefStrings[ 1 ];
                }
            }
        }
    } else {
        viewSettings = settingsData;
    }
    viewSettings.showSeparator = true; // show separator always for first cut
    if( viewSettings.showMultiFeatureCol ) {
        viewSettings.borderType = 'aroundBorder';
    } else {
        viewSettings.borderType = 'none';
    }
    return viewSettings;
};

/**
 * This function should return an array of selected objects
 * @param {objects} objects in tree
 * @returns {Array} array of selectedObjects
 */
export const convertToArray = ( objects ) => {
    return _.isArray( objects ) ? objects : [ objects ];
};

export default exports = {
    setVisibilityOfEditCommandInPWA,
    processPartialErrors,
    getRevRuleCacheStatusForContext,
    getFormattedDateString,
    getEventDataFromEventMap,
    getFormattedDateFromUTC,
    isUTCFormatString,
    updateRevisionRuleOnPerspective,
    prepareUniqueId,
    postProcessGetRevisionRulesFromPlatform,
    selectRevisionRuleInDropdown,
    selectRevisionRuleDbValueInDropdown,
    getSelectedObjectsForSOA,
    getConfigPerspective,
    getShowFamiliesExpansionMap,
    updateViewModelTreeNodeSummary,
    updateAllNodesSummary,
    getVariabilityNodes,
    closeToolsAndInfoPanel,
    getPropertiesInformationUIDs,
    updateDirtyVMOs,
    getListOfUnsavedColumns,
    getViewModelProperty,
    postProcessValidateProductConfigurations,
    setIsLeafProperty,
    isConstraintsEditorPropInfoNodeUid,
    isConstraintsEditorPropInfoNode,
    isEnumeratedFamily,
    isObjectFreeForm,
    validateFreeFormAndEnumeratedParentVMO,
    getLocaleTextBundle,
    getIconURL,
    getUniqueID,
    getOriginalColumnKeyFromSplitColumnKey,
    isFilterCriteriaSatisfied,
    handleEditModeSync,
    getUnconfiguredTypeForGrid,
    getUnconfiguredIndicatorTooltipForGrid,
    isColumnWithEdits,
    isFamilyType,
    updateCompletenessStatusAndViolations,
    clearCompletenessStatusesOnModules,
    initLegend,
    getLocalizedOperatorStrings,
    getNonGridableExpressionList,
    showNotificationMessageForNonGridableExpressionsIfApplicable,
    toggleBooleanProperty,
    echoInput,
    resetAdvancedReuseAndInlineAuthoringMode,
    vcvViewSettings,
    convertToArray
};
