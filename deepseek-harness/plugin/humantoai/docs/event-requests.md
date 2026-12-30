# More details: from a user request to event handlers

Sample requests, and what a tool should generate in the JSON for each.

## How to read a request

1. **Source:** the control the user acts on ("when I click the Add button").
2. **Event:** what the user does. A click is `onClick`, a changed value is `onChange`, a table row click is `onRowClick`, opening is `onLoad`.
3. **Handler:** what should happen.
4. **Target:** what it happens to. With a target the handler is `riseListen`; without one it is `rise`.

A tool may only use a handler that the source's event offers (see `allnodesprops.json`).

## About the JSON snippets

The snippets are shortened. They show only what changes from request to request: the handler, its settings and its target. Start from the full node in [eventHandlers.md](eventHandlers.md), which also has `id`, `sequence`, `label`, `value` and each setting's `_type`, and take the target's real `id`, `name` and `key` from the screen. Names such as `employee.v1` and `cancel_button` are made up.

## Choosing between similar handlers

A tool can decide from the words and the context.

| Request is about | Use |
|---|---|
| Going to another area (dashboard, list, report) | `showArtifact` |
| A short task on a screen, then coming back (add, edit, view details), or "modal" | `showArtifactAsModal` |
| Opening one section (group) as a popup | `showComponentAsPopup` |
| Saving the record | `saveHandler` |
| Sending to a process flow (approve, reject, submit) | `eventEmitter` |
| Emptying values | `clearHandler` |
| Loading data again | `refreshElement` |
| Reloading the whole page | `refreshScreen` |
| Making something unusable but still visible | `disableElement` |
| Removing something from view | `hideElement` |
| Filling a group from a table row | `bindTran` |
| Copying data or a server response into a target | `copyFormData` |

If the request does not say how to open a screen, for example "open Edit Profile when I click Add", editing suggests `showArtifactAsModal`. "Open the User Dashboard" suggests `showArtifact`.

## Requests with several steps

Handlers run in the order they are arranged. For "when I click Save, ask me first, then save, tell me it worked and clear the form":

1. `confirmMsg` on the Save button's `onClick`
2. In its success branch: `saveHandler`, then `infoMsg`, then `clearHandler` with the form group as target

```json
{"type":"handlerNode","name":"confirmMsg","eventContext":"rise","children":[{"type":"responseNode","name":"success","children":[{"type":"handlerNode","name":"saveHandler","eventContext":"rise"},{"type":"handlerNode","name":"infoMsg","eventContext":"rise"},{"type":"handlerNode","name":"clearHandler","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|form_group","elementType":"group"}]}]},{"type":"responseNode","name":"fail","children":[]}]}
```

## Visibility

### disableElement

If user needs "disable the Cancel button when I click the Save button" - tool needs to generate `disableElement` from Save button (`onClick`), target is Cancel button. Cancel is disabled when the user clicks Save.

```json
{"type":"handlerNode","name":"disableElement","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|group|cancel_button","elementType":"button"}]}
```

### enableElement

If user needs "enable the Submit button when I click the Verify button" - tool needs to generate `enableElement` from Verify button (`onClick`), target is Submit button. Submit becomes usable again.

```json
{"type":"handlerNode","name":"enableElement","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|group|submit_button","elementType":"button"}]}
```

### hideElement

If user needs "hide the Salary field when I click the Hide Salary button" - tool needs to generate `hideElement` from Hide Salary button (`onClick`), target is Salary text input. Salary is hidden and keeps its value.

> The target must be a single field, not a group.

```json
{"type":"handlerNode","name":"hideElement","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|group|salary","elementType":"textinput"}]}
```

### showElement

If user needs "show the Salary field when I click the Show Salary button" - tool needs to generate `showElement` from Show Salary button (`onClick`), target is Salary text input. The hidden field appears.

> The target must be a single field, not a group.

```json
{"type":"handlerNode","name":"showElement","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|group|salary","elementType":"textinput"}]}
```

## Navigation

### showArtifact

If user needs "open a 'User Dashboard' screen when I click the Add button" or "route to  'User Dashboard' screen when I click the Add button" - tool needs to generate `showArtifact` from Add button (`onClick`), target is User Dashboard screen. The app goes to that screen as a full page.

If user needs "when I click the Open button, I have to open the 'Employee Details' screen" - tool needs to generate `showArtifact` from Open button (`onClick`), target is Employee Details screen.

If user needs "when I click the Back button, I have to route to the 'Employee List' screen" - tool needs to generate `showArtifact` from Back button (`onClick`), target is Employee List screen.

> For these, the target's `name` is `employee_details.v1` or `employee_list.v1`, with the matching `label`, for example `employee_details.v1|Root`.

```json
{"type":"handlerNode","name":"showArtifact","eventContext":"riseListen","children":[{"type":"screen","name":"user_dashboard.v1","label":"user_dashboard.v1|Root"}]}
```

### showArtifactAsModal

If user needs "open the 'Edit Profile' screen as a modal when I click the Add button" - tool needs to generate `showArtifactAsModal` from Add button (`onClick`), target is Edit Profile screen. The screen opens in a window over the current one.

```json
{"type":"handlerNode","name":"showArtifactAsModal","eventContext":"riseListen","hlr":{"params":[{"name":"width","value":"800px"},{"name":"height","value":"550px"},{"name":"needLabel","value":true,"subSelection":{"_true":{"content":{"value":"Edit Profile"},"variant":{"value":"subheader-3"}}}},{"name":"position","value":"center"},{"name":"showOverlay","value":true}]},"children":[{"type":"screen","name":"edit_profile.v1","label":"edit_profile.v1|Root"}]}
```

### showComponentAsPopup

If user needs "show the Address section as a popup when I click the View Address button" - tool needs to generate `showComponentAsPopup` from View Address button (`onClick`), target is Address group. Only that group opens, as a popup.

If user needs "when I select a table row, I have to open the 'Salary Details' group in the 'Payroll' screen as a modal" - tool needs to generate `showComponentAsPopup` from table (`onRowClick`), target is Salary Details group on the Payroll screen.

> For this one, the target's `name` is `payroll.v1|salary_details`, with `elementType` `group`.

```json
{"type":"handlerNode","name":"showComponentAsPopup","eventContext":"riseListen","hlr":{"params":[{"name":"width","value":"450px"},{"name":"height","value":"500px"},{"name":"position","value":"center"},{"name":"showOverlay","value":true}]},"children":[{"type":"screen","name":"employee.v1|address_group","elementType":"group"}]}
```

### activateTab

If user needs "go to the 'Payment' tab when I click the Next button" - tool needs to generate `activateTab` from Next button (`onClick`), target is tab group. The tab group switches to the Payment tab.

If user needs "when I click the Open button, I have to see the 'Address' tab" - tool needs to generate `activateTab` from Open button (`onClick`), target is tab group. The tab group switches to the Address tab.

If user needs "I have to select the 'Address' tab when I click the Save button" - tool needs to generate `activateTab` from Save button (`onClick`), target is tab group. The tab group switches to the Address tab.

> Set the tab name to the tab asked for (Payment or Address). Its JSON key is not in any sample yet.

```json
{"type":"handlerNode","name":"activateTab","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|tab_group","elementType":"tab_group"}]}
```

### closeHandler

If user needs "close the popup when I click the Cancel button" or "close the modal when I click the Cancel button" or "close the dialog when I click the Cancel button" - tool needs to generate `closeHandler` from Cancel button (`onClick`), with no target. The popup or modal that holds the screen closes.

```json
{"type":"handlerNode","name":"closeHandler","eventContext":"rise","children":[]}
```

## Data

### clearHandler

If user needs "clear the form when I click the Reset button" - tool needs to generate `clearHandler` from Reset button (`onClick`), target is form group. All field values and validation messages in the group are cleared.

If user needs "clear the User name data when I click the Clear button" - tool needs to generate `clearHandler` from Clear button (`onClick`), target is User name text input.

If user needs "clear the user table when I click the Save button" - tool needs to generate `clearHandler` from Save button (`onClick`), target is user table.

```json
{"type":"handlerNode","name":"clearHandler","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|form_group","elementType":"group"}]}
```

### refreshElement

If user needs "reload the Employee table when I click the Refresh button" - tool needs to generate `refreshElement` from Refresh button (`onClick`), target is Employee table. The table loads its data again.

If user needs "reload the State combobox when I select the Country dropdown" - tool needs to generate `refreshElement` from Country dropdown (`onClick`), target is State combobox.

If user needs "refresh the User textinput when I click the Refresh button" - tool needs to generate `refreshElement` from Refresh button (`onClick`), target is User text input.

```json
{"type":"handlerNode","name":"refreshElement","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|employee_table","elementType":"table"}]}
```

### copyFormData

If user needs "copy the Billing Address into the Shipping Address when I click the Same As Billing button" - tool needs to generate `copyFormData` from Same As Billing button (`onClick`), target is Shipping Address group. The data is copied into the target group.

> button.ejs does not read isFullDataBinding.

If user needs "copy the data from User group to User data group when I select the IsMarried radio" - tool needs to generate `copyFormData` from IsMarried radio (`onChange`), target is User data group.

> Not possible with the current `allnodesprops.json`: `radio`, `radiobutton` and `radiogroup` do not offer `copyFormData` on any event. A group, dropdown, combobox, text input or button can.

```json
{"type":"handlerNode","name":"copyFormData","eventContext":"riseListen","hlr":{"params":[{"name":"path","value":""},{"name":"isFullDataBinding","value":false}]},"children":[{"type":"screen","name":"employee.v1|shipping_group","elementType":"group"}]}
```

### bindTran

If user needs "show the details of an employee when I click a row in the table" - tool needs to generate `bindTran` from table (`onRowClick`), target is Employee Details group. The clicked row fills the group.

If user needs "when I select the User table row, I have to copy that row's data to User group" or "data needs to move from User table to User group when I click a particular row" - tool needs to generate `bindTran` from User table (`onRowClick`), target is User group.

```json
{"type":"handlerNode","name":"bindTran","eventContext":"riseListen","hlr":{"params":[{"name":"path","value":""},{"name":"isFullDataBinding","value":false}]},"children":[{"type":"screen","name":"employee.v1|employee_details","elementType":"group"}]}
```

### getFormData

If user needs "load the customer details into the form data when I click the Load button" - tool needs to generate `getFormData` from Load button (`onClick`), target is Customer group. The group's values are merged into the button's data.

If user needs "get the User group data when I click the Get button" - tool needs to generate `getFormData` from Get button (`onClick`), target is User group.

```json
{"type":"handlerNode","name":"getFormData","eventContext":"riseListen","hlr":{"params":[{"name":"primaryKey","value":""}]},"children":[{"type":"screen","name":"employee.v1|customer_group","elementType":"group"}]}
```

### copyDropdownData

If user needs "fill the City Code field when the user picks a City" - tool needs to generate `copyDropdownData` from City dropdown (`onClick`), target is City Code text input. One column of the chosen option is written into the field.

> Set the column name. Its JSON key is not in any sample yet.

```json
{"type":"handlerNode","name":"copyDropdownData","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|group|city_code","elementType":"textinput"}]}
```

### copySourceValue

If user needs "make the State list depend on the chosen Country (part 1, on Country)" - tool needs to generate `copySourceValue` from Country dropdown (`onClick`), with no target. Country is marked as the source and passes its value on.

> Use together with getSourceValue. Set the column name; its JSON key is not in any sample yet.

```json
{"type":"handlerNode","name":"copySourceValue","eventContext":"rise","children":[]}
```

### getSourceValue

If user needs "make the State list depend on the chosen Country (part 2)" - tool needs to generate `getSourceValue` from State dropdown (`onClick`), target is Country dropdown. The State data is filtered by the value received.

> Set the column name. Its JSON key is not in any sample yet.

```json
{"type":"handlerNode","name":"getSourceValue","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|group|country","elementType":"dropdown"}]}
```

## Saving and flow

### saveHandler

If user needs "save the record when I click the Save button" - tool needs to generate `saveHandler` from Save button (`onClick`), with no target. The data is saved.

```json
{"type":"handlerNode","name":"saveHandler","eventContext":"rise","hlr":{"params":[{"name":"needClearValue","value":false},{"name":"needToast","value":true,"subSelection":{"_true":{"content":{"value":"message"},"position":{"value":"success"}}}}]},"children":[]}
```

### eventEmitter

If user needs "approve the request when I click the Approve button" - tool needs to generate `eventEmitter` from Approve button (`onClick`), with no target. The data is sent to the process flow.

If user needs "call the Update API when I click the Update button" - tool needs to generate `eventEmitter` from Update button (`onClick`), with no target.

> No template reads status.

```json
{"type":"handlerNode","name":"eventEmitter","eventContext":"rise","hlr":{"params":[{"name":"status","value":"Approved"},{"name":"needClearValue","value":false}]},"children":[]}
```

### hasDataHandler

If user needs "after saving, show 'Saved' only if the server returned data, otherwise 'Failed'" - tool needs to generate `hasDataHandler` from Save button (`onClick`), with no target. Put it after saveHandler or eventEmitter. Its success and fail branches hold the next handlers.

```json
{"type":"handlerNode","name":"hasDataHandler","eventContext":"rise","hlr":{"params":[{"name":"path","value":"data"}]},"children":[]}
```

### pushToRedisHandler

If user needs "keep the data in Redis when I click the Draft button" - tool needs to generate `pushToRedisHandler` from Draft button (`onClick`), with no target. Meant to save the data to Redis.

> It may fail at present: button.ejs calls a function it does not define.

```json
{"type":"handlerNode","name":"pushToRedisHandler","eventContext":"rise","children":[]}
```

## Messages

### infoMsg

If user needs "show the message 'Data saved successfully' after I click Save" - tool needs to generate `infoMsg` from Save button (`onClick`), with no target. A toast is shown.

```json
{"type":"handlerNode","name":"infoMsg","eventContext":"rise","hlr":{"params":[{"name":"message","value":"Data saved successfully"},{"name":"type","value":"success"},{"name":"isAsync","value":false}]},"children":[]}
```

### confirmMsg

If user needs "ask for confirmation before deleting when I click the Delete button" - tool needs to generate `confirmMsg` from Delete button (`onClick`), with no target. Handlers in the success branch run on Confirm, those in the fail branch on Cancel.

```json
{"type":"handlerNode","name":"confirmMsg","eventContext":"rise","hlr":{"params":[{"name":"title","value":"Delete"},{"name":"content","value":"Do you want to delete this record?"}]},"children":[]}
```

## Memory

### setValueToMemory

If user needs "remember the Email so another screen can use it" - tool needs to generate `setValueToMemory` from Email text input (`onChange`), with no target. The value is stored under a name.

```json
{"type":"handlerNode","name":"setValueToMemory","eventContext":"rise","hlr":{"params":[{"name":"memoryVariables","value":"","items":[{"key":"email","svalue":"email","isDynamic":true}]}]},"children":[]}
```

### getValueFromMemory

If user needs "fill the Email with the remembered value" - tool needs to generate `getValueFromMemory` from Email text input (`onBlur`), with no target. The stored value is put into the field.

```json
{"type":"handlerNode","name":"getValueFromMemory","eventContext":"rise","hlr":{"params":[{"name":"memoryVariables","value":[],"items":[{"value":{"key":{"value":"email"},"isDynamicKey":{"value":false}}}]}]},"children":[]}
```

### filterValueFromMemory

If user needs "when the table loads, show only the orders of the remembered customer" - tool needs to generate `filterValueFromMemory` from table (`onLoad`), with no target. The stored values are added to the search before the table loads.

> Set the memory variables. No sample yet.

```json
{"type":"handlerNode","name":"filterValueFromMemory","eventContext":"rise","children":[]}
```

## Filtering

### setSearchFilters

If user needs "filter the Orders table by the chosen Status when I click the Search button" - tool needs to generate `setSearchFilters` from Search button (`onClick`), target is Orders table. The table is filtered.

> Also needs "Filter Conditions": take its structure from the full JSON.

```json
{"type":"handlerNode","name":"setSearchFilters","eventContext":"riseListen","hlr":{"params":[{"name":"bindData","value":false},{"name":"needClear","value":false}]},"children":[{"type":"screen","name":"employee.v1|orders_table","elementType":"table"}]}
```

### filterEventemitter

If user needs "filter the Sales chart when the user picks a Region" - tool needs to generate `filterEventemitter` from Region dropdown (`onClick`), target is Sales chart. The target is filtered and reloads.

> Set the filter conditions. No sample yet.

```json
{"type":"handlerNode","name":"filterEventemitter","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|group|sales_chart","elementType":"barchart"}]}
```

## Selection and records

### selectFirstRecord

If user needs "select the first row of the table when I click the First button" - tool needs to generate `selectFirstRecord` from First button (`onClick`), target is Employee table. The first row is selected.

If user needs "when I click the Select button, I have to select the User table's first record" - tool needs to generate `selectFirstRecord` from Select button (`onClick`), target is User table.

```json
{"type":"handlerNode","name":"selectFirstRecord","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|employee_table","elementType":"table"}]}
```

### resetSelection

If user needs "unselect all rows when I click the Clear Selection button" - tool needs to generate `resetSelection` from Clear Selection button (`onClick`), target is Employee table. No row stays selected.

```json
{"type":"handlerNode","name":"resetSelection","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|employee_table","elementType":"table"}]}
```

### goNext

If user needs "move to the next record when I click the Next button" - tool needs to generate `goNext` from Next button (`onClick`), target is record list. The next record is selected.

```json
{"type":"handlerNode","name":"goNext","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|records","elementType":"table"}]}
```

### goPrevious

If user needs "move to the previous record when I click the Back button" - tool needs to generate `goPrevious` from Back button (`onClick`), target is record list. The previous record is selected.

```json
{"type":"handlerNode","name":"goPrevious","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|records","elementType":"table"}]}
```

### saveSessionData

If user needs "keep this entry and let me add more before the final save" - tool needs to generate `saveSessionData` from Add button (`onClick`), with no target. The chosen groups are stored in the session.

> In button.ejs only the record being edited is updated; adding a new one is skipped.

```json
{"type":"handlerNode","name":"saveSessionData","eventContext":"rise","hlr":{"params":[{"name":"availableGroups","value":["eb0b9e0944394052ada4b8020db45d6a"]}]},"children":[]}
```

### previousSessionData

If user needs "show the previous stored entry when I click the Previous button" - tool needs to generate `previousSessionData` from Previous button (`onClick`), with no target. The groups are filled with the earlier entry.

```json
{"type":"handlerNode","name":"previousSessionData","eventContext":"rise","hlr":{"params":[{"name":"availableGroups","value":["eb0b9e0944394052ada4b8020db45d6a"]}]},"children":[]}
```

### nextSessionData

If user needs "show the next stored entry when I click the Next button" - tool needs to generate `nextSessionData` from Next button (`onClick`), with no target. The groups are filled with the later entry.

```json
{"type":"handlerNode","name":"nextSessionData","eventContext":"rise","hlr":{"params":[{"name":"availableGroups","value":["eb0b9e0944394052ada4b8020db45d6a"]}]},"children":[]}
```

## Files and viewers

### scanHandler

If user needs "scan documents when I click the Scan button" - tool needs to generate `scanHandler` from Scan button (`onClick`), target is document viewer. The scanned files are added to the viewer.

If user needs "scan documents when I click the Scan button, then bind the scanned records to the User Document viewer" - tool needs to generate `scanHandler` from Scan button (`onClick`), target is User Document viewer.

```json
{"type":"handlerNode","name":"scanHandler","eventContext":"riseListen","hlr":{"params":[{"name":"scanType","value":"FOLDER"},{"name":"path","value":""}]},"children":[{"type":"screen","name":"employee.v1|group|documentviewer","elementType":"documentviewer"}]}
```

### setFileName

If user needs "show the uploaded file names in a field" - tool needs to generate `setFileName` from document uploader (`onClick`), target is File Names text input. The names are written, separated by commas.

```json
{"type":"handlerNode","name":"setFileName","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|group|file_names","elementType":"textinput"}]}
```

### handleImageChange

If user needs "keep separate form values for each image" - tool needs to generate `handleImageChange` from image (`onChange`), target is details group. The form is saved and loaded as the image changes.

```json
{"type":"handlerNode","name":"handleImageChange","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|details_group","elementType":"group"}]}
```

### handleDocumentChange

If user needs "keep separate form values for each document" - tool needs to generate `handleDocumentChange` from document viewer (`onChange`), target is details group. The form is saved and loaded as the document changes.

```json
{"type":"handlerNode","name":"handleDocumentChange","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|details_group","elementType":"group"}]}
```

### exportData

If user needs "download the table as Excel when I click the Export button" - tool needs to generate `exportData` from Export button (`onClick`), target is table. The export options open.

```json
{"type":"handlerNode","name":"exportData","eventContext":"riseListen","hlr":{"params":[{"name":"exportFormat","value":["XLSX"]}]},"children":[{"type":"screen","name":"employee.v1|employee_table","elementType":"table"}]}
```

### getSelectedImage

If user needs "save the image that is on screen when I click Save" - tool needs to generate `getSelectedImage` from Save button (`onClick`), target is document viewer. The shown file is included in the save.

> Place it before saveHandler or eventEmitter.

```json
{"type":"handlerNode","name":"getSelectedImage","eventContext":"riseListen","hlr":{"params":[{"name":"needClearValue","value":true}]},"children":[{"type":"screen","name":"employee.v1|group|documentviewer","elementType":"documentviewer"}]}
```

### clearSelectedImage

If user needs "remove the shown document when I click the Remove button" - tool needs to generate `clearSelectedImage` from Remove button (`onClick`), target is document viewer. The shown file is removed.

```json
{"type":"handlerNode","name":"clearSelectedImage","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|group|documentviewer","elementType":"documentviewer"}]}
```

### nextImage

If user needs "show the next image when I click the Next button" - tool needs to generate `nextImage` from Next button (`onClick`), target is document viewer. The next image is shown.

```json
{"type":"handlerNode","name":"nextImage","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|group|documentviewer","elementType":"documentviewer"}]}
```

### previousImage

If user needs "show the previous image when I click the Previous button" - tool needs to generate `previousImage` from Previous button (`onClick`), target is document viewer. The previous image is shown.

```json
{"type":"handlerNode","name":"previousImage","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|group|documentviewer","elementType":"documentviewer"}]}
```

## Triggering and screen

### triggerButtonClick

If user needs "when I change the Amount, run what the Calculate button does" - tool needs to generate `triggerButtonClick` from Amount text input (`onChange`), target is Calculate button. The button's click handlers run.

If user needs "when I select the Country dropdown option, trigger the Save button" - tool needs to generate `triggerButtonClick` from Country dropdown (`onClick`), target is Save button.

```json
{"type":"handlerNode","name":"triggerButtonClick","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|group|calculate_button","elementType":"button"}]}
```

### triggerExternalButtonClick

If user needs "when I click Apply, make the Search button on another screen reload and run" - tool needs to generate `triggerExternalButtonClick` from Apply button (`onClick`), target is Search button. The target button reloads its data, then runs its click handlers.

If user needs "when I click the Show button, make the Search button on another screen reload and be triggered" - tool needs to generate `triggerExternalButtonClick` from Show button (`onClick`), target is Search button on the other screen.

```json
{"type":"handlerNode","name":"triggerExternalButtonClick","eventContext":"riseListen","children":[{"type":"screen","name":"transaction_search.v1|group|search_button","elementType":"button"}]}
```

### triggerElement

If user needs "when the Code field changes, fire the click event of the Lookup button" - tool needs to generate `triggerElement` from Code text input (`onChange`), target is Lookup button. The target runs its own handlers for that event.

> button.ejs listens for onClick only.

If user needs "when I click the Refresh button, I have to trigger the User name text input" - tool needs to generate `triggerElement` from Refresh button (`onClick`), target is User name text input.

> A text input listens for `onChange` and `onBlur`, so set Target Event to one of those.

```json
{"type":"handlerNode","name":"triggerElement","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|group|lookup_button","elementType":"button"}]}
```

### setEventEmitterData

If user needs "put the server answer to my spoken request into the Result field" - tool needs to generate `setEventEmitterData` from speech to text input (`onChange`), target is Result text input. The eventEmitter response is written into the field.

> Use after eventEmitter.

```json
{"type":"handlerNode","name":"setEventEmitterData","eventContext":"riseListen","children":[{"type":"screen","name":"employee.v1|group|result","elementType":"textinput"}]}
```

### refreshScreen

If user needs "reload the page when I click the Refresh button" - tool needs to generate `refreshScreen` from Refresh button (`onClick`), with no target. The whole screen reloads; unsaved data is lost.

```json
{"type":"handlerNode","name":"refreshScreen","eventContext":"rise","children":[]}
```

## Requests no handler can do yet

If user needs "when I select the State combobox option, automatically set true to the IsMarried checkbox" - no handler sets a fixed value such as `true` on a control. `copyFormData` only copies data that already exists, and no template reads its `setValue` setting. A tool should say this cannot be done, not generate a handler.
