// Copyright (c) 2021 Siemens
/* global */

/**
 * @module js/FgfSubsetRecipeChipsService
 */

import AwParseService from 'js/awParseService';
import AwChip from 'viewmodel/AwChipViewModel';
import FgfIconAndRecipeChip from 'viewmodel/FgfIconAndRecipeChipViewModel';
import AwButton from 'viewmodel/AwButtonViewModel';
import eventBus from 'js/eventBus';
import AwPopup from 'viewmodel/AwPopupViewModel';
import AwIconButton from 'viewmodel/AwIconButtonViewModel';
import RecipeOperatorSelector from 'viewmodel/RecipeOperatorSelectorViewModel';
import _ from 'lodash';


export let resetDisplayOverflow = ( data ) => {
    return _.cloneDeep( data.recipeChips );
};

export let calculateOverflow = ( elementRefList, data, moreText ) => {
    var tabElems;
    var displayChips = [];
    var overflownChips = [];
    var breakIndex = undefined;

    if ( elementRefList ) {
        let chiplist = elementRefList.get( 'chiplist' ).current;

        if( !chiplist ) {
            return breakIndex;
        }

        if( !tabElems ) {
            tabElems = chiplist.querySelectorAll( '.aw-widgets-chip' );
        }

        let displayedRecipeChipsElems = [ ...tabElems ];
        let totalVisibleArea =  chiplist.parentElement.parentElement.clientHeight * 0.4   - 70;
        let chipElementHeight = chiplist.parentElement.clientHeight;
        let totalCalculatedArea =  chipElementHeight;

        if ( totalCalculatedArea > totalVisibleArea ) {
            for( var j = 0; j < displayedRecipeChipsElems.length; j++ ) {
                totalCalculatedArea -= 26;
                if( totalCalculatedArea < totalVisibleArea ) {
                    breakIndex = displayedRecipeChipsElems.length - j;
                    break;
                }
            }
        }

        displayChips = data.recipeChips;
        overflownChips = [];
        if ( data.overflowConfig.overflownChips.length > 0 && displayedRecipeChipsElems.length < data.recipeChips.length ) {
            let chips = data.recipeChips;
            overflownChips = chips.slice( displayedRecipeChipsElems.length );
            displayChips = chips.slice( 0, displayedRecipeChipsElems.length );
        } else if ( breakIndex > 0 ) {
            let chips = data.recipeChips;
            overflownChips = chips.slice( breakIndex );
            displayChips = chips.slice( 0, breakIndex );
        }
    } else if ( data.overflowConfig.overflownChips.length !== 0 && data.displayRecipeChips.length !== 0 ) {
        overflownChips = data.overflowConfig.overflownChips;
        displayChips = data.displayRecipeChips;
    } else {
        overflownChips = [];
        displayChips = data.recipeChips;
    }

    let displayOverflowButton = overflownChips.length + ' ' + moreText;
    return  { displayChips, overflownChips, displayOverflowButton };
};

/**
   * render function for fgfSubsetRecipeChips
   * @param {*} props context for render function interpolation
   * @returns {JSX.Element} react component
   */
export const fgfSubsetRecipeChipsRenderFunction = ( props ) => {
    const { viewModel, actions, elementRefList, subPanelContext } = props;
    const { data, i18n } = viewModel;
    let { chipOverflowPopup } = actions;
    let chipListRef = elementRefList.get( 'chiplist' ).current;
    let chipCondition = {
        conditions: {
        }
    };


    const doNothing = () => {
    };

    const showFilterRecipeChipPanel = () =>{
        let loadedVMO = data.displayRecipeChips;
        return (
            <div className='aw-search-breadcrumb-chipsPanel'>
                <div className='aw-layout-flexbox aw-widgets-chipListPanel' ref={elementRefList.get( 'chiplist' )}>
                    { data.displayRecipeChips && data.displayRecipeChips.length > 0 && loadedVMO.map( ( chipModel, index ) => {
                        return (
                            <>
                                <FgfIconAndRecipeChip chip={chipModel} key={index} recipeObject={AwParseService.instance( 'props.recipeObject' )( { props, data,  i18n, actions, subPanelContext } )} >
                                </FgfIconAndRecipeChip>
                            </>
                        );
                    } )}
                    {showClearAll()}
                </div>
            </div>
        );
    };

    const filterChipOverflowPanel = () =>{
        if ( data.overflowConfig.overflownChips && data.overflowConfig.overflownChips.length > 0 ) {
            return (
                <div className ='sw-chip-overflowContainerPanel' ref={chipOverflowPopup.reference}>
                    <AwButton
                        className='sw-chip-overflowButtonPanel'
                        action={openOverflow}
                        closeAction={closePopup}
                        buttonType='chromeless'
                        label= {data.displayOverflowButton}>
                        {data.displayOverflowButton}
                    </AwButton>
                    <AwPopup {...chipOverflowPopup.options}>
                        <div className='aw-layout-flexbox aw-widgets-overflow-chipListPanel sw-column'>
                            { data.overflowConfig.overflownChips.map( ( chipModel, index ) => {
                                if( chipModel.chipFilterType === 'Proximity' ) {
                                    const editProximityRecipe = () => {
                                        //Open the sub panel to set the recipe input
                                        var panelName = chipModel.recipeTerm.criteriaType + 'Widget';
                                        var eventData = {
                                            nextActiveView: panelName,
                                            recipeOperator: null,
                                            recipeTerm: chipModel.recipeTerm,
                                            proximityRecipeIndexToUpdate: chipModel.recipeTermIndex
                                        };
                                        eventBus.publish( 'occmgmt4gf.updateSubsetSharedDataForPanelNavigation', eventData );
                                    };
                                    return (
                                        <AwChip
                                            chip={chipModel}
                                            action={editProximityRecipe}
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
                                    );
                                }
                                return (
                                    <AwChip
                                        chip={chipModel}
                                        action={doNothing()}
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
                                );
                            } )}
                        </div>
                    </AwPopup>
                </div>
            );
        }
    };

    const openOverflow = () => {
        if( !chipOverflowPopup.open ) {
            chipOverflowPopup.show( {
                width: 'auto',
                height: 'auto'
            } );
        }
    };

    const closePopup = () => {
        chipOverflowPopup.hide();
    };

    const showClearAll = () =>{
        if ( data.displayRecipeChips && data.displayRecipeChips.length > 0 ) {
            return (
                <>
                    { filterChipOverflowPanel()}
                    <AwButton className='aw-search-clearAll' buttonType='chromeless' action={actions.clearAllConfirmationMessage}>{i18n.ClearText}</AwButton>
                </>
            );
        }
        return null;
    };

    // Window resize
    eventBus.subscribe( 'aw.windowResize', function() {
        reCalculateOverflow();
    } );

    const reCalculateOverflow = _.debounce( () => {
        //Reset Display Chips to display all breadcrumbs

        actions.resetDisplayChipArray();
        if ( chipListRef ) {
            //Recalculate Overflow
            actions.calculateOverflow();
        }
    } );

    return (
        <>
            {showFilterRecipeChipPanel()}
        </>
    );
};

const FgfSubsetRecipeChipsService = {
    calculateOverflow,
    resetDisplayOverflow
};

export default FgfSubsetRecipeChipsService;
