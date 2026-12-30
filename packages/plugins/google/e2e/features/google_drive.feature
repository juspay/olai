Feature: An agent reads Drive and Docs, and each can be switched off on its own

  Every scenario connects the fake Google's account. The agent is the scripted
  one: `call tool <name> with <json>` is one tool call, exactly as written. The
  fake Google holds an invented Drive: `cabinets.md`, the Google document
  `kitchen plan`, a photo, a survey over 50 MB, and a contract under rights
  management, which Google will not hand an agent.

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: An agent searches Drive, reads a file and a document, and downloads one
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_drive_search with {\"query\":\"title contains 'cabinets'\"}"
    Then the Google drive_search story says "1 file"
    When I ask the agent "call tool google_drive_read with {\"file\":\"f-cabinets\"}"
    Then the Google drive_read story says "cabinets.md"
    And the agent's answer mentions "60 cm"
    When I ask the agent "call tool google_docs_read with {\"document\":\"f-plan\"}"
    Then the Google docs_read story says "read"
    When I ask the agent "call tool google_drive_download with {\"file\":\"f-plan\",\"as\":\"application/pdf\",\"filename\":\"plan.pdf\"}"
    Then the Google drive_download story says "plan.pdf · 53 bytes"
    And no file named "plan.pdf" is in the served directory
    And the fake Google received 1 search_files call
    And the fake Google received 1 read_file_content call
    And the fake Google received 1 read_doc call
    And the fake Google received 1 download_file_content call
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: A file Google will not hand an agent is refused in Google's words
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_drive_read with {\"file\":\"f-contract\"}"
    Then the failed tool call, opened, says "ineligible to be used in generative AI contexts"
    When I ask the agent "call tool google_drive_download with {\"file\":\"f-survey\"}"
    Then the failed tool call, opened, says "over 50 MB"
    And the fake Google received 0 download_file_content calls
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Switching Drive off takes its tools away, keeps Docs' tools, and keeps the sign-in
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    And olai offers 5 Google drive tools
    And olai offers 6 Google docs tools
    When I close the plugins panel
    And I flip the preference "plugin-google-drive"
    Then file "_olai/Settings.olai" has namespace "google" setting "drive" as "no"
    And olai offers 0 Google drive tools
    And olai offers 6 Google docs tools
    And olai offers 16 Google mail tools
    When I press Escape on the preferences
    And I open the plugins panel
    Then the Google line reads connected
    And Google's consent screen was shown 1 time
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Switching Docs off takes its tools away, keeps Drive's tools, and keeps the sign-in
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    And olai offers 5 Google drive tools
    And olai offers 6 Google docs tools
    When I close the plugins panel
    And I flip the preference "plugin-google-docs"
    Then file "_olai/Settings.olai" has namespace "google" setting "docs" as "no"
    And olai offers 0 Google docs tools
    And olai offers 5 Google drive tools
    And olai offers 16 Google mail tools
    When I press Escape on the preferences
    And I open the plugins panel
    Then the Google line reads connected
    And Google's consent screen was shown 1 time
    And there should be no page errors
