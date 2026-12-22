/** PHP that drush runs. Each line it prints as NUNE_<TAG>:<json> is read back by fixtures.ts. */
export const CREATE_ENTITIES = `
$resolve = function ($value) use (&$resolve, &$refs) {
  if (is_array($value)) { return array_map($resolve, $value); }
  if (!is_string($value) || !str_starts_with($value, '@')) { return $value; }
  if (str_starts_with($value, '@@')) { return substr($value, 1); }
  return $refs[substr($value, 1)] ?? throw new \\InvalidArgumentException("Unknown fixture $value. Define it earlier in the file.");
};
try {
  foreach ($specs as $spec) {
    $definition = \\Drupal::entityTypeManager()->getDefinition($spec['type']);
    $values = $definition->getKey('bundle') ? [$definition->getKey('bundle') => $spec['bundle'] ?? throw new \\InvalidArgumentException($spec['name'] . ' needs a bundle')] : [];
    $entity = \\Drupal::entityTypeManager()->getStorage($spec['type'])->create($values);
    foreach ($spec['fields'] as $field => $value) {
      if (!$entity->hasField($field)) { throw new \\InvalidArgumentException($spec['name'] . " has no field $field"); }
      $entity->set($field, $resolve($value));
    }
    if ($spec['type'] === 'user' && !isset($spec['fields']['status'])) { $entity->set('status', 1); }
    $moderation = 'content_moderation.moderation_information';
    if (!isset($spec['fields']['moderation_state']) && \\Drupal::hasService($moderation) && \\Drupal::service($moderation)->isModeratedEntity($entity)) {
      $entity->set('moderation_state', 'published');
    }
    $entity->save();
    $refs[$spec['name']] = $entity;
    print "\\nNUNE_CREATED:" . json_encode(['name' => $spec['name'], 'type' => $spec['type'], 'id' => (string) $entity->id(), 'uuid' => $entity->uuid(), 'url' => NULL]);
    if ($entity->hasLinkTemplate('canonical')) {
      print "\\nNUNE_URL:" . json_encode(['name' => $spec['name'], 'url' => $entity->toUrl()->toString()]);
    }
  }
  print "\\nNUNE_DONE:{}\\n";
}
catch (\\Throwable $e) {
  print "\\nNUNE_ERROR:" . json_encode(['message' => $e->getMessage()]) . "\\n";
}`;

export const REMOVE_ENTITIES = `
foreach ($specs as $spec) {
  try {
    \\Drupal::service('entity.repository')->loadEntityByUuid($spec['type'], $spec['uuid'])?->delete();
    print "\\nNUNE_REMOVED:" . json_encode(['uuid' => $spec['uuid']]) . "\\n";
  }
  catch (\\Throwable $e) {
    print "\\nNUNE_ERROR:" . json_encode(['message' => $spec['name'] . ': ' . $e->getMessage()]) . "\\n";
  }
}`;
