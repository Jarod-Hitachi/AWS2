
/**
 * @module js/gmcTableTreeDataService
 * Shapes paged children for aw-splm-table tree mode
 */
import _ from 'lodash';

/**
 * Framework passes the REST result automatically as arg #1.
 * We pass parent node as an extra parameter from the ViewModel function binding.
 *
 * @param {Object} result            REST response (result.data.data is parent→children map)
 * @param {Object} parentNode        Node being expanded (or synthetic top)
 * @returns {{parentNode:Object, childNodes:Array, totalChildCount:number, startChildNdx:number}}
 */
export const loadGMCTreeTableData = (result, parentNode = {}) => {
  const payload = result?.data || {};
  const byParent = payload.data || {};

  const children = byParent[parentNode.uid] || [];

  const parentLevel = Number.isFinite(parentNode.levelNdx) ? parentNode.levelNdx : -1;

  _.forEach(children, (n) => {
    n.uid = n.uid || n.id || _.uniqueId('gmc-');
    n.id = n.id || n.uid;
    n.displayName = n.displayName || n.id;
    n.levelNdx = parentLevel + 1;
    // No images/icons/decorators required.
    // Ensure props contain: digit / object_name / description for default cells.
  });

  return {
    parentNode,
    childNodes: children,
    totalChildCount: children.length,
    startChildNdx: 0
  };
};

export default { loadGMCTreeTableData };
