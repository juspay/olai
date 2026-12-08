@scratch:chat
Feature: Plugins depend on doors
  The Spaces mirror consumes chat.seating. Its reading disappears with its
  provider and returns on reactivation, without importing the provider package.

  @rows:vault,olai,chat,claude,xyne-spaces,ws,web-app,mcp,ui-renderer,layout,sidebar,preferences,theme,plugin-inspector,navigation,outlines,markdown,files,capture,trash,vault-plugins
  Scenario: A mirror follows its seating provider off and back on
    Given I open the app
    And I mark the page
    When I open the plugins panel
    Then the plugins panel says nothing more about "xyne-spaces"
    When I switch the plugin "chat" off
    Then the plugins panel says "xyne-spaces" is "chat.seating"
    When I switch the plugin "chat" on
    Then the plugins panel says nothing more about "xyne-spaces"
    When I switch the plugin "chat" off
    Then the plugins panel says "xyne-spaces" is "chat.seating"
    When I switch the plugin "chat" on
    Then the plugins panel says nothing more about "xyne-spaces"
    And the page has not reloaded
    And there should be no page errors

  @rows:vault,olai,xyne-spaces,ws,web-app,mcp,ui-renderer,layout,sidebar,preferences,theme,plugin-inspector,navigation,outlines,markdown,files,capture,trash,vault-plugins
  Scenario: A mirror waiting at startup activates when chat first arrives
    Given I open the app
    When I open the plugins panel
    Then the plugins panel says "xyne-spaces" is "chat.seating"
    When I switch the plugin "chat" on
    Then the plugins panel says nothing more about "xyne-spaces"
    And there should be no page errors

  @rows:vault,olai,chat,claude,identity,ws,web-app,mcp,ui-renderer,layout,sidebar,preferences,theme,plugin-inspector,navigation,outlines,markdown,files,capture,trash,vault-plugins
  Scenario: The transcript follows the shared viewer when identity leaves and returns
    Given I am the Tailscale user "ada@example.com"
    And I open the app
    And I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "the viewer is shared"
    Then the agent's answer mentions "you said: the viewer is shared"
    And my transcript speaker is "ada@example.com"
    When I open the plugins panel
    And I switch the plugin "identity" off
    And I close the plugins panel
    Then my transcript speaker is "You"
    When I open the plugins panel
    And I switch the plugin "identity" on
    And I close the plugins panel
    Then my transcript speaker is "ada@example.com"
    And there should be no page errors

  @git:repo @rows:vault,olai,git,ws,web-app,mcp,ui-renderer,layout,sidebar,preferences,theme,plugin-inspector,navigation,outlines,markdown,files,capture,trash,vault-plugins
  Scenario: An MCP client records the transport writer without chat
    Given I open the app
    And a terminal agent is connected to the served directory
    When the terminal agent captures "a transport write" in "house.olai"
    And the terminal agent commits as "record the transport write"
    Then the last commit is "olai: record the transport write" by "mcp"
    And there should be no page errors

  # `search` and `alerts` are in this selection because the case asserts chat
  # has NO browser warning once identity arrives. Its matcher and attention
  # components name search.readings and alerts.channel; leaving either out
  # would assert an unrelated absence alongside identity.viewer. Link-preview
  # owns the location consumed by chat's optional preview contribution, and
  # `dashboard` stands behind the service chat's Now seat names.
  @rows:vault,olai,alerts,chat,claude,search,ws,web-app,mcp,ui-renderer,layout,sidebar,preferences,theme,plugin-inspector,navigation,outlines,markdown,files,capture,trash,vault-plugins,link-preview,dashboard
  Scenario: The speaker waits visibly while the conversation remains usable
    Given I am the Tailscale user "ada@example.com"
    And I open the app
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "identity can arrive later"
    Then the agent's answer mentions "you said: identity can arrive later"
    And my transcript speaker is "You"
    And my transcript speaker wears an anonymous silhouette
    When I open the plugins panel
    Then the plugins panel says "chat" is "In this tab (speaker): still starting (needs identity.viewer)."
    And the browser service catalog excludes "identity.viewer"
    When I switch the plugin "identity" on
    Then the plugin "chat" has no browser warning
    And the browser service catalog includes "identity.viewer"
    When I close the plugins panel
    Then my transcript speaker is "ada@example.com"
    When I open the plugins panel
    And I switch the plugin "identity" off
    Then the plugins panel says "chat" is "In this tab (speaker): still starting (needs identity.viewer)."
    And the browser service catalog excludes "identity.viewer"
    When I close the plugins panel
    Then my transcript speaker is "You"
    And my transcript speaker wears an anonymous silhouette
    And the page has not reloaded
    And there should be no page errors
