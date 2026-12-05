@scratch:chat
Feature: Node agents recover their durable sessions after capacity eviction
  Scenario: Opening a ninth node lets an older idle node sleep and reopening resumes its session
    Given the harness keeps distinct sessions on disk
    And I rewrite "capacity.olai" as its nine tasks
    And I open the outline "capacity.olai"
    When I open the node menu of "task-1"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 1"
    And the node agent's fold is ready
    And I ask the agent "message for task 1"
    Then the agent has answered "message for task 1" exactly once
    When I remember this conversation as "first"
    When I close the agent fold
    And I open the outline "yard.olai"
    And I open the outline "capacity.olai"
    And I open the node menu of "task-2"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 2"
    And the node agent's fold is ready
    And I ask the agent "message for task 2"
    Then the agent has answered "message for task 2" exactly once
    When I close the agent fold
    And I open the outline "yard.olai"
    And I open the outline "capacity.olai"
    And I open the node menu of "task-3"
    Then the node menu stays below the app header
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 3"
    And the node agent's fold is ready
    And I ask the agent "message for task 3"
    Then the agent has answered "message for task 3" exactly once
    When I close the agent fold
    And I open the outline "yard.olai"
    And I open the outline "capacity.olai"
    And I start chats on tasks 4 to 8, each "answered, with its fold closed, away to the yard and back"
    And I open the node menu of "task-9"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 9"
    And the node agent's fold is ready
    And I ask the agent "message for task 9"
    Then the agent has answered "message for task 9" exactly once
    And the agent "task-1" stands "asleep"
    And the agent "task-9" stands "idle"
    When I press the agent "task-1"
    Then the panel is in the remembered conversation "first"
    And the panel header names the node agent "capacity task 1"
    And the agent has answered "message for task 1" exactly once
    And the agent "task-2" stands "asleep"
    When I ask the agent "continue after eviction"
    Then the agent has answered "continue after eviction" exactly once
    And the agent has answered "message for task 1" exactly once
    And there should be no page errors
