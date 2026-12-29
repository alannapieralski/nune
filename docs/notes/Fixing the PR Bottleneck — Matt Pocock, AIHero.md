Source: https://www.youtube.com/watch?v=LlgiOCmFG_w
Skills: 
# Software Factories
Instead of human initiating some of the work, we're passing some of this initiation to our agents. 

## Automated Checks:
1. Deterministic checks (Cheap): Checks that will get all the low hanging fruit issues in the code
	1. Linting
	2. Tests
	3. Typechecking
	4. Code quality metrics
2. Automated review (a bit more expensive): A review of the checks to make sure that they're not lying.
	1. Agent code review
3. Human review (Very expensive)
	1. People looking at the PR

## Automated review

### Common agent issues
- Tautological tests which just reassert what the code is already explicitly doing
	- They're bad, because they're structure sensitive
- Tests that can't fail
### Deep modules
[[Deep modules]]
### Imposing coding standards
Don't put the coding standards in your implementer agents. It makes the implementation overloaded.
`/code-review` skill for following the coding standards. 

We run it in a review sub agent instead.

*(Slide not included)*

## Speed up human review
Stop the slop: If you raise the quality of the code, the review will be significantly quicker

### A human-friendly PR
High code quality, concise description, concrete evidence.

`/pr` skill - writes a pull request body optimised for easy human review.

This is a skill that should be implemented individually for one's specific use cases. 

Merge danger: Important concept that optimises the effort we put into a PR. Some PRs need a lot of description and comments in code, some of them require none. 
*(Slide not included)*

`/show-me` really useful skill that visualises what the PR is changing. Probably a good idea to use it in PR with more merge danger.

### Review the system
You never want to write the same comment twice. 
#### How?
Create a mechanism to improve on the automated review without much overhead of doing that. 
`/retro` (restrospective) skill - suggests automated checks & coding standards to make the next review easier
