/**
 * @fileOverview The "searchDCD" plugin.
 * This plugin is used to add prediction text to work instructions editor.
 */
'use strict';

(function() {
    /* globals CKEDITOR: false */
    CKEDITOR.plugins.add('searchDCD', {
        init: function(editor) {
            function matchKeyboardShortcut(range) {
                if (!range.collapsed) {
                    return null;
                }
                return CKEDITOR.plugins.textMatch.match(range, matchCallback);
            }

            /** Match the text with the given || character and load the view */
            function matchCallback(text, offset) {
                //Regex for character '||' to open dcd popup
                let pattern = /\|{2}(\w|\s)*(?!.*\|{2}(\w|\s)*)/;
             
                let match = text.slice(0, offset)
                    .match(pattern);
                if (!match) {
                    editor.eventBus.publish("wi.closeAutoPredictListPopup");
                    return null;
                }
                let popupOffset = getPopupOffset();

                let eventData = {
                    popupOffset : popupOffset,
                    viewTobeLoaded : 'DCDSearchList'
                }
                editor.eventBus.publish("wi.openAutoPredictPopup", eventData);

                return {
                    start: match.index,
                    end: offset
                };
            }

            function getPopupOffset() {
                let dummyElement = editor.document.createElement('span');
                editor.insertElement(dummyElement);
                let obj = dummyElement.$;
                let cursor = {
                    x: 0,
                    y: 0
                };

                cursor.keydown = false;

                while (obj.offsetParent) {
                    cursor.x += obj.offsetLeft;
                    cursor.y += obj.offsetTop;
                    obj = obj.offsetParent;
                }
                cursor.x += obj.offsetLeft;
                cursor.y += obj.offsetTop;
                cursor.keydown = true;

                dummyElement.remove();

                let popupWidth = 350;
                let shiftOffset = 5;

                //get CKEDITOR instance offset
                let ckeditorInstanceID = $(".wi-editor-textarea #cke_" + editor.name);

                let leftOffset = ckeditorInstanceID.offset().left + cursor.x + shiftOffset;
                let topOffset = ckeditorInstanceID.offset().top + cursor.y + shiftOffset;

                //if popup does not fit in the WI Container
                if (cursor.x + popupWidth > ckeditorInstanceID.width() && cursor.x - popupWidth > 0) {
                    leftOffset = ckeditorInstanceID.offset().left + cursor.x - popupWidth - shiftOffset;
                }
                return {
                    top: topOffset,
                    left: leftOffset
                };

            }

            var autocomplete = new CKEDITOR.plugins.autocomplete(editor, {
                textTestCallback: matchKeyboardShortcut,
                dataCallback: function filterListByText(matchInfo, callback) {
                    callback(null);
                }
            });
        }
    });
})();
