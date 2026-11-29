local toolchain, game, output = assert(arg[1]), assert(arg[2]), assert(arg[3])
package.path = toolchain..'/script/?.lua;'..toolchain..'/script/?/init.lua;'..package.path
package.cpath = toolchain..'/bin/?.dll;'..package.cpath
local storage = assert(require('ffi.casclib').open(game), 'Cannot open local Warcraft III CASC storage')
for _, name in ipairs({'Common.j', 'Blizzard.j'}) do
    local contents = assert(storage:load_file('war3.w3mod:Scripts\\'..name), 'Missing CASC file '..name)
    local file = assert(io.open(output..'/'..name, 'wb'))
    assert(file:write(contents))
    file:close()
end
