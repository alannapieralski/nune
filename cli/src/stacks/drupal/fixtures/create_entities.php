<?php

$specs = json_decode(base64_decode('NUNE_SPECS'), TRUE);
$refs = [];

$report = function (string $tag, array $data) {
  print "\nNUNE_$tag:" . json_encode((object) $data) . "\n";
};

$resolve = function ($value) use (&$resolve, &$refs) {
  if (is_array($value)) {
    return array_map($resolve, $value);
  }

  if (!is_string($value) || !str_starts_with($value, '@')) {
    return $value;
  }

  if (str_starts_with($value, '@@')) {
    return substr($value, 1);
  }

  $name = substr($value, 1);

  return $refs[$name] ?? throw new \InvalidArgumentException("Unknown fixture $value. Define it earlier in the file.");
};

$createEntity = function (array $spec) {
  $entityTypes = \Drupal::entityTypeManager();
  $bundleKey = $entityTypes->getDefinition($spec['type'])->getKey('bundle');
  $values = [];

  if ($bundleKey) {
    $values[$bundleKey] = $spec['bundle'] ?? throw new \InvalidArgumentException($spec['name'] . ' needs a bundle');
  }

  return $entityTypes->getStorage($spec['type'])->create($values);
};

$setFields = function ($entity, array $spec) use ($resolve) {
  foreach ($spec['fields'] as $field => $value) {
    if (!$entity->hasField($field)) {
      throw new \InvalidArgumentException($spec['name'] . " has no field $field");
    }

    $entity->set($field, $resolve($value));
  }
};

$isModerated = function ($entity) {
  $moderation = 'content_moderation.moderation_information';

  return \Drupal::hasService($moderation) && \Drupal::service($moderation)->isModeratedEntity($entity);
};

$publish = function ($entity, array $spec) use ($isModerated) {
  if ($spec['type'] === 'user' && !isset($spec['fields']['status'])) {
    $entity->set('status', 1);
  }

  if (!isset($spec['fields']['moderation_state']) && $isModerated($entity)) {
    $entity->set('moderation_state', 'published');
  }
};

$reportCreated = function ($entity, array $spec) use ($report) {
  $report('CREATED', [
    'name' => $spec['name'],
    'type' => $spec['type'],
    'id' => (string) $entity->id(),
    'uuid' => $entity->uuid(),
    'url' => NULL,
  ]);
};

$rolesOf = function ($entity) {
  return $entity instanceof \Drupal\user\UserInterface ? $entity->getRoles(TRUE) : [];
};

$assertRolesKept = function ($entity, array $wantedRoles, string $name) use ($rolesOf) {
  $lostRoles = array_diff($wantedRoles, $rolesOf($entity));

  if ($lostRoles) {
    throw new \RuntimeException("$name was saved without its roles (" . implode(', ', $lostRoles) . '). A module on this site sets roles another way. With Personas, set the personas field instead of roles');
  }
};

$reportUrl = function ($entity, string $name) use ($report) {
  if (!$entity->hasLinkTemplate('canonical')) {
    return;
  }

  $report('URL', ['name' => $name, 'url' => $entity->toUrl()->toString()]);
};

try {
  foreach ($specs as $spec) {
    $entity = $createEntity($spec);

    $setFields($entity, $spec);
    $publish($entity, $spec);

    $wantedRoles = $rolesOf($entity);
    $entity->save();

    $refs[$spec['name']] = $entity;

    $reportCreated($entity, $spec);
    $assertRolesKept($entity, $wantedRoles, $spec['name']);
    $reportUrl($entity, $spec['name']);
  }

  $report('DONE', []);
}
catch (\Throwable $error) {
  $report('ERROR', ['message' => $error->getMessage()]);
}
