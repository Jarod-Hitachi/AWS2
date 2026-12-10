// Copyright (c) 2022 Siemens
/* global */

/**
 * @module js/FgfIconAndRecipeChipService
 */

import AwChip from 'viewmodel/AwChipViewModel';
import AwIconButton from 'viewmodel/AwIconButtonViewModel';
import eventBus from 'js/eventBus';
import AwCommandBar from 'viewmodel/AwCommandBarViewModel';

/**
  * render function for fgfIconAndRecipeChip
  * @param {*} props context for render function interpolation
  * @returns {JSX.Element} react component
  */
export const fgfIconAndRecipeChipRenderFunction = ( props ) => {
    const { viewModel, actions } = props;
    const { data } = viewModel;
    let chipCondition = {
        conditions: {
        }
    };

    const doNothing = () => {
    };

    const getIcon = ( chipModel ) => {
        if( chipModel.uiIconId  === '' ) { return; }
        switch ( chipModel.recipeTerm.criteriaOperatorType ) {
            case 'Filter':
            case 'Include':
            case 'Exclude':
                return <AwCommandBar anchor='aw_filterRecipeOperator' context={chipModel}
                ></AwCommandBar>;
            default:
                return;
        }
    };

    const showIconAndRecipeChip = () => {
        if ( props.chip ) {
            let chipModel = props.chip;
            let index = data.index;
            let editProximityRecipe;
            if( chipModel.chipFilterType === 'Proximity' ) {
                editProximityRecipe = () => {
                    //Open the sub panel to set the recipe input
                    var panelName = chipModel.recipeTerm.criteriaType + 'Widget';
                    var eventData = {
                        nextActiveView: panelName,
                        recipeOperator: chipModel.recipeTerm.criteriaOperatorType,
                        recipeTerm: chipModel.recipeTerm,
                        proximityRecipeIndexToUpdate: chipModel.recipeTermIndex
                    };
                    eventBus.publish( 'occmgmt4gf.updateSubsetSharedDataForPanelNavigation', eventData );
                };
            }

            return <>
                {
                    getIcon( chipModel )
                }
                <AwChip
                    chip={chipModel}
                    action={chipModel.chipFilterType === 'Proximity' ? editProximityRecipe : doNothing()}
                    uiIconAction={actions.removeFilterAction}
                    key={index}
                    chipCondition={chipCondition}>
                    { chipModel.children && chipModel.children.map( ( chipChildModel, childIndex ) => {
                        return (
                            <AwChip
                                chip={chipChildModel}
                                action={doNothing()}
                                uiIconAction={actions.removeFilterAction}
                                key={childIndex}
                                chipCondition={chipCondition}>
                            </AwChip>
                        );
                    } )}
                </AwChip>
            </>
            ;
        }
    };

    return (
        <>
            {showIconAndRecipeChip()}
        </>
    );
};

export let initialize = ( chip, key ) => {
    var recipeItem;
    var recipeIndex;
    var recipeOperator;

    recipeItem = chip.recipeTerm;
    recipeIndex = chip.recipeTermIndex;
    recipeOperator = chip.recipeTerm.criteriaOperatorType;

    return { recipeItem, recipeIndex, recipeOperator, chip, key };
};

const FgfIconAndRecipeChipService = {
    initialize
};

export default FgfIconAndRecipeChipService;


