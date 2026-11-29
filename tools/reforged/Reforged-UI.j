globals
    hashtable ChoiceRF_UI = null
    hashtable ChoiceRF_ButtonNames = null
    integer ChoiceRF_ButtonCount = 0
    framehandle array ChoiceRF_ButtonFrames
    framehandle array ChoiceRF_ButtonNormal
    framehandle array ChoiceRF_ButtonPressed
    framehandle array ChoiceRF_ButtonDisabled
    real array ChoiceRF_MouseX
    real array ChoiceRF_MouseY
    boolean array ChoiceRF_MouseKnown
    group ChoiceRF_Selected = null
    boolean array ChoiceRF_CBS_Channel
endglobals

function ChoiceRF_OnMouse takes nothing returns nothing
    local integer slot = GetPlayerId(GetTriggerPlayer())
    local real mouseX = BlzGetTriggerPlayerMouseX()
    local real mouseY = BlzGetTriggerPlayerMouseY()
    // The engine reports (0,0) outside the world viewport.
    if mouseX != 0. or mouseY != 0. then
        set ChoiceRF_MouseX[slot] = mouseX
        set ChoiceRF_MouseY[slot] = mouseY
        set ChoiceRF_MouseKnown[slot] = true
    endif
endfunction

function ChoiceRF_InitUI takes nothing returns nothing
    local trigger mouse = CreateTrigger()
    local integer slot = 0
    set ChoiceRF_UI = InitHashtable()
    set ChoiceRF_ButtonNames = InitHashtable()
    set ChoiceRF_Selected = CreateGroup()
    call BlzLoadTOCFile("UI\\ChoiceReforged\\Interface.toc")
    loop
        exitwhen slot >= 12
        call TriggerRegisterPlayerEvent(mouse, Player(slot), EVENT_PLAYER_MOUSE_MOVE)
        set slot = slot + 1
    endloop
    call TriggerAddAction(mouse, function ChoiceRF_OnMouse)
    set mouse = null
endfunction

function ChoiceRF_GetMouseWorldX takes nothing returns real
    return ChoiceRF_MouseX[GetPlayerId(GetLocalPlayer())]
endfunction

function ChoiceRF_GetMouseWorldY takes nothing returns real
    return ChoiceRF_MouseY[GetPlayerId(GetLocalPlayer())]
endfunction

function ChoiceRF_GetLocalSelected takes player owner returns unit
    if owner != GetLocalPlayer() then
        return null
    endif
    call GroupClear(ChoiceRF_Selected)
    call GroupEnumUnitsSelected(ChoiceRF_Selected, owner, null)
    return FirstOfGroup(ChoiceRF_Selected)
endfunction

function ChoiceRF_GetFrameContext takes framehandle frame returns integer
    return LoadInteger(ChoiceRF_UI, GetHandleId(frame), -1)
endfunction

function ChoiceRF_GetFrameByName takes string name, integer context returns framehandle
    local integer buttonIndex = LoadInteger(ChoiceRF_ButtonNames, StringHash(name), context)
    local framehandle frame
    if buttonIndex != 0 then
        return ChoiceRF_ButtonFrames[buttonIndex]
    endif
    set frame = BlzGetFrameByName(name, context)
    if frame != null then
        call SaveInteger(ChoiceRF_UI, GetHandleId(frame), -1, context)
    endif
    return frame
endfunction

function ChoiceRF_CreateFrameByType takes string kind, string name, framehandle parent, string inherits, integer context returns framehandle
    local framehandle frame
    local integer buttonIndex
    local integer templateContext
    local string prefix = SubString(name, 0, 6)
    if kind == "SIMPLEBUTTON" and inherits == "" and (prefix == "Tavern" or prefix == "Select" or prefix == "ShopOp") then
        // These buttons are constructed during the common UI initialization.
        set ChoiceRF_ButtonCount = ChoiceRF_ButtonCount + 1
        set buttonIndex = ChoiceRF_ButtonCount
        set templateContext = 24000 + buttonIndex
        set frame = BlzCreateFrame("ChoiceRFButton", parent, 0, templateContext)
        set ChoiceRF_ButtonFrames[buttonIndex] = frame
        set ChoiceRF_ButtonNormal[buttonIndex] = BlzGetFrameByName("ChoiceRFNormal", templateContext)
        set ChoiceRF_ButtonPressed[buttonIndex] = BlzGetFrameByName("ChoiceRFPressed", templateContext)
        set ChoiceRF_ButtonDisabled[buttonIndex] = BlzGetFrameByName("ChoiceRFDisabled", templateContext)
        if frame != null then
            call SaveInteger(ChoiceRF_ButtonNames, StringHash(name), context, buttonIndex)
            call SaveInteger(ChoiceRF_UI, GetHandleId(frame), -2, buttonIndex)
        endif
    elseif kind == "SIMPLEGRID" then
        set frame = BlzCreateFrameByType("SIMPLEFRAME", name, parent, inherits, context)
    else
        set frame = BlzCreateFrameByType(kind, name, parent, inherits, context)
    endif
    if frame != null then
        call SaveInteger(ChoiceRF_UI, GetHandleId(frame), -1, context)
    endif
    return frame
endfunction

function ChoiceRF_SetFrameTexture takes framehandle frame, string texture, integer state, boolean blend returns nothing
    local integer id = GetHandleId(frame)
    local integer buttonIndex = LoadInteger(ChoiceRF_UI, id, -2)
    if frame == null then
        return
    endif
    call SaveStr(ChoiceRF_UI, id, 100+state, texture)
    if state == 0 and buttonIndex == 0 then
        call BlzFrameSetTexture(frame, texture, 0, blend)
    elseif buttonIndex != 0 then
        if state == 0 then
            call BlzFrameSetTexture(ChoiceRF_ButtonNormal[buttonIndex], texture, 0, blend)
        elseif state == 1 then
            call BlzFrameSetTexture(ChoiceRF_ButtonPressed[buttonIndex], texture, 0, blend)
        elseif state == 2 then
            call BlzFrameSetTexture(ChoiceRF_ButtonDisabled[buttonIndex], texture, 0, blend)
        endif
    endif
endfunction

function ChoiceRF_GetFrameTexture takes framehandle frame, integer state returns string
    return LoadStr(ChoiceRF_UI, GetHandleId(frame), 100+state)
endfunction

function ChoiceRF_SetFrameColourEx takes framehandle frame, integer state, integer colour returns nothing
    local integer buttonIndex = LoadInteger(ChoiceRF_UI, GetHandleId(frame), -2)
    if frame == null then
        return
    endif
    if buttonIndex == 0 and state == 0 then
        call BlzFrameSetVertexColor(frame, colour)
    elseif buttonIndex != 0 then
        if state == 0 then
            call BlzFrameSetVertexColor(ChoiceRF_ButtonNormal[buttonIndex], colour)
        elseif state == 1 then
            call BlzFrameSetVertexColor(ChoiceRF_ButtonPressed[buttonIndex], colour)
        elseif state == 2 then
            call BlzFrameSetVertexColor(ChoiceRF_ButtonDisabled[buttonIndex], colour)
        endif
    endif
endfunction

function ChoiceRF_SetFrameGridSize takes framehandle grid, integer rows, integer columns returns nothing
    call SaveInteger(ChoiceRF_UI, GetHandleId(grid), -3, rows)
    call SaveInteger(ChoiceRF_UI, GetHandleId(grid), -4, columns)
endfunction

function ChoiceRF_SetFrameGridFrame takes framehandle grid, integer row, integer column, framehandle frame returns nothing
    local integer id = GetHandleId(grid)
    local integer rows = LoadInteger(ChoiceRF_UI, id, -3)
    local integer columns = LoadInteger(ChoiceRF_UI, id, -4)
    if frame != null and rows > 0 and columns > 0 then
        call BlzFrameSetParent(frame, grid)
        call BlzFrameClearAllPoints(frame)
        call BlzFrameSetPoint(frame, FRAMEPOINT_CENTER, grid, FRAMEPOINT_TOPLEFT, BlzFrameGetWidth(grid)*(I2R(column)+.5)/I2R(columns), -BlzFrameGetHeight(grid)*(I2R(row)+.5)/I2R(rows))
    endif
endfunction
