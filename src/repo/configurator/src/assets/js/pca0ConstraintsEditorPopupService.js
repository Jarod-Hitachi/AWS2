// Copyright (c) 2024 Siemens

/**
 * This module contain methods to write constraints in
 * Constraints Editor popup using Formula Suggester.
 *
 * @module js/pca0ConstraintsEditorPopupService
 */

import configuratorUtils from 'js/configuratorUtils';
import pca0Constants from 'js/Pca0Constants';

/**
 * Returns PCA Grid from variant formula - suitable for SOA input
 * @param {Object} constraintEditorObj Object containing one of the cfg0SubjectCondition or cfg0ApplicabilityCondition edited using formula suggester and one as it is.
 * @param {String} editedExpression - Edited expression string
 * @returns {Object} Edited and unedited expressions converted into PCA Grid form
 */
let _getGridFromExpression = ( constraintEditorObj, editedExpression ) => {
    let pcaExpression = {
        configExpressionSet: [ {
            configExpressionSections: [ {
                formula: editedExpression,
                expressionType: constraintEditorObj.editingExpressionType === pca0Constants.PROPERTY_NAMES.CFG_SUBJECT_CONDITION ?
                    pca0Constants.EXPRESSION_TYPES.SUBJECT_EXPRESSION : pca0Constants.EXPRESSION_TYPES.CONDITION_EXPRESSION,
                subExpressions: []
            },
            {
                formula: constraintEditorObj.editingExpressionType === pca0Constants.PROPERTY_NAMES.CFG_SUBJECT_CONDITION ?
                    constraintEditorObj.cfg0ApplicabilityCondition.dbValue : constraintEditorObj.cfg0SubjectCondition.dbValue,
                expressionType: constraintEditorObj.editingExpressionType === pca0Constants.PROPERTY_NAMES.CFG_SUBJECT_CONDITION ?
                    pca0Constants.EXPRESSION_TYPES.CONDITION_EXPRESSION : pca0Constants.EXPRESSION_TYPES.SUBJECT_EXPRESSION,
                subExpressions: []
            }
            ]
        } ]
    };

    let pcaExpressionList = [];
    pcaExpressionList.push( pcaExpression );
    return {
        [constraintEditorObj.constraintRuleUid]: pcaExpressionList
    };
};

let exports = {};

/**
 * Initialize Constraint editor popup atomic objects formula with internal formula, display formula and editorObject with propertyDisplayName, editContext, isDirtyFormula etc. for suggester
 * And add editingExpressionType, cfg0ApplicabilityCondition, cfg0SubjectCondition and constraintRuleUid to constraint editor object.
 * @param {Object} popUpContext Popup context data.
 * @param {Object} constraintEditorObj  Constraint editor object
 * @param {Object} formulaRef  Atomic data to store display formula and internal formula.
 * @param {Object} editorObject Editor properties atomic object e.g. header,editContext
 * @returns {Object} returns updated constraints editor popup properties .
 */
export const initializeEditorProps = ( popUpContext, constraintEditorObj, formulaRef, editorObject ) => {
    // For suggester use
    let clonedFormulas = { ...formulaRef.getAtomicData() };
    clonedFormulas.internal = popUpContext.prop.dbValue;
    clonedFormulas.display = popUpContext.prop.uiValue;
    formulaRef.setAtomicData( clonedFormulas );

    // For suggester use
    let clonedEditorObject = { ...editorObject.getAtomicData() };
    clonedEditorObject.editContext = 'editing';
    clonedEditorObject.isDirtyFormula = false;
    clonedEditorObject.propertyDisplayName = popUpContext.vmo.cellHeader1 + ' :: ' + popUpContext.prop.propertyDisplayName;
    editorObject.setAtomicData( clonedEditorObject );

    let clonedConstraintsEditorObj = { ...constraintEditorObj };
    clonedConstraintsEditorObj.editingExpressionType = popUpContext.prop.propertyName;
    clonedConstraintsEditorObj.cfg0ApplicabilityCondition = popUpContext.vmo.props.cfg0ApplicabilityCondition;
    clonedConstraintsEditorObj.cfg0SubjectCondition = popUpContext.vmo.props.cfg0SubjectCondition;
    clonedConstraintsEditorObj.constraintRuleUid = popUpContext.prop.parentUid;

    return clonedConstraintsEditorObj;
};

/**
 * Hide constraints editor if it is opened as popup
 * @param {Object} popupApi sub panel context data.
 */
export const closeConstraintsEditorPopup = ( popupApi ) => {
    popupApi.hide();
};

/**
 * Get JSON string of modified expressions to be saved
 * This will Populate 'selectedExpressions' SOA Input required for setVariantExpressionData3 SOA.
 * Convert to PCA Grid format
 * Convert selected expression JSON object to selected expression json string array
 * for ex.
 * {
 *  objectUid1:  [ ConfigExprSet: [] ],
 *  objectUid2: [ ConfigExprSet: [] ],
 *  objectUid3: [ ConfigExprSet: [] ]
 * }
 * will be converted to
 * [
 *  { objectUid1: [ ConfigExprSet: [] ] },
 *  { objectUid2: [ ConfigExprSet: [] ] },
 *  { objectUid3: [ ConfigExprSet: [] ] }
 * ]
 * @param {String} constraintEditorObj - Object containing one of the cfg0SubjectCondition or cfg0ApplicabilityCondition edited using formula suggester and one as it is.
 * @param {String} editedExpression - Edited expression string
 * @returns {Array} Array of json string of selected expressions converted into PCA grid form suitable for input to setVariantExpressionData3 soa.
 */
export const convertGridFromFormulaToJsonString = ( constraintEditorObj, editedExpression ) => {
    return configuratorUtils.convertSelectedExpressionJsonObjectToString( _getGridFromExpression( constraintEditorObj, editedExpression ) );
};

export default exports = {
    initializeEditorProps,
    closeConstraintsEditorPopup,
    convertGridFromFormulaToJsonString
};
