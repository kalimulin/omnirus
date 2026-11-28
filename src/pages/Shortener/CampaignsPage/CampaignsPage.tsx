import { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Heading,
  Text,
  Flex,
  Input,
  InputGroup,
  InputLeftElement,
  Button,
  IconButton,
  Tooltip,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  FormControl,
  FormLabel,
  Textarea,
  useDisclosure,
  VStack,
  useToast,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
} from '@chakra-ui/react';
import {
  SearchIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  LinkIcon,
  EditIcon,
  InfoOutlineIcon,
  DownloadIcon,
  ArrowForwardIcon,
} from '@chakra-ui/icons';
import {
  fetchCampaigns,
  fetchCampaignStatistics,
  fetchCampaignLinksSummary,
  createCampaign,
  updateCampaign,
  deleteCampaign,
  isApiConfigured,
} from '@/api/shortener';
import { useAuth } from '@/auth/AuthContext';
import SpinnerLoader from '@/components/atoms/Loaders/SpinnerLoader/SpinnerLoader';
import { LimitExceededModal } from '@/components/shortener/LimitExceededModal/LimitExceededModal';
import type { CampaignRow } from '@/types/shortener';
import './CampaignsPage.scss';

const ITEMS_PER_PAGE = 6;
const STATS_REFRESH_INTERVAL_MS = 30_000;

type PageState = 'loading' | 'has-data' | 'empty' | 'error';

// ─── Edit Modal ───────────────────────────────────────────────────────────────

interface EditModalProps {
  campaign: CampaignRow | null; // null means 'create new'
  isOpen: boolean;
  onClose: () => void;
  onSave: (updated: CampaignRow) => void;
}

function EditCampaignModal({
  campaign,
  isOpen,
  onClose,
  onSave,
}: EditModalProps) {
  const isEdit = !!campaign;
  const toast = useToast();

  const [name, setName] = useState(campaign?.name || '');
  const [description, setDescription] = useState(campaign?.description || '');
  const [prevCampaign, setPrevCampaign] = useState(campaign);
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);

  if (campaign !== prevCampaign || isOpen !== prevIsOpen) {
    setPrevCampaign(campaign);
    setPrevIsOpen(isOpen);
    if (campaign) {
      setName(campaign.name);
      setDescription(campaign.description || '');
    } else {
      setName('');
      setDescription('');
    }
  }

  const handleSave = () => {
    if (!name.trim()) {
      toast({
        title: 'Название кампании обязательно',
        status: 'error',
        duration: 4000,
        isClosable: true,
      });
      return;
    }

    const newCampaign: CampaignRow = campaign || {
      id: Date.now().toString(),
      name: name.trim(),
      description: description.trim(),
      tags: [],
      createdAt: new Date().toISOString(),
      linksCount: 0,
      shortLinksCount: 0,
      totalClicks: 0,
    };

    onSave({
      ...newCampaign,
      name: name.trim(),
      description: description.trim(),
    });
    onClose();
    if (isEdit) {
      toast({
        title: 'Кампания успешно сохранена',
        status: 'success',
        duration: 4000,
        isClosable: true,
      });
    } else {
      toast({
        title: 'Кампания успешно создана',
        description:
          'Добавьте целевой URL и разметку — ссылки появятся в кампании',
        status: 'success',
        duration: 5000,
        isClosable: true,
      });
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="2xl" isCentered>
      <ModalOverlay className="campaigns-modal__overlay" />
      <ModalContent className="campaigns-modal__content">
        <ModalHeader className="campaigns-modal__header" pb={2}>
          {isEdit ? 'Редактировать кампанию' : 'Создать кампанию'}
        </ModalHeader>
        <ModalCloseButton className="campaigns-modal__close-btn" />

        <ModalBody className="campaigns-modal__body" px={6} py={4}>
          <VStack spacing={6} align="stretch">
            <FormControl isRequired>
              <FormLabel
                className="campaigns-modal__form-label"
                fontWeight="600"
                mb={3}
              >
                Название кампании
              </FormLabel>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Летняя распродажа"
                className="campaigns-modal__input"
                bg="var(--primary-bg)"
                border="1px solid var(--slate-200)"
                borderRadius="8px"
                px={4}
                py={3}
                height="auto"
              />
            </FormControl>

            <FormControl>
              <FormLabel
                className="campaigns-modal__form-label"
                fontWeight="600"
                mb={3}
              >
                Описание кампании
              </FormLabel>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Три посадочные страницы: категория, хит и лендинг акции."
                className="campaigns-modal__input"
                resize="vertical"
                rows={3}
                bg="var(--primary-bg)"
                border="1px solid var(--slate-200)"
                borderRadius="8px"
                px={4}
                py={3}
              />
              <Text fontSize="13px" color="var(--text-secondary)" mt={2}>
                Показывается в карточке кампании, чтобы вы не забыли ее
                назначение.
              </Text>
            </FormControl>
          </VStack>
        </ModalBody>

        <ModalFooter
          className="campaigns-modal__footer"
          bg="transparent"
          px={6}
          py={5}
        >
          <Button
            variant="ghost"
            color="var(--text)"
            borderRadius="10px"
            fontSize="14px"
            fontWeight={500}
            _hover={{ bg: 'var(--zinc-100)' }}
            onClick={onClose}
          >
            Отмена
          </Button>
          <Button
            bg="var(--primary)"
            color="white"
            borderRadius="10px"
            fontSize="14px"
            fontWeight={600}
            _hover={{ bg: 'var(--btn-hover)' }}
            _active={{ bg: 'var(--text-link)' }}
            onClick={handleSave}
            rightIcon={<ArrowForwardIcon />}
            pl="20px"
            pr="16px"
          >
            {isEdit ? 'Сохранить изменения' : 'Создать кампанию'}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

// ─── Campaign Card ────────────────────────────────────────────────────────────

interface CampaignCardProps {
  campaign: CampaignRow;
  onEdit: (campaign: CampaignRow, e: React.MouseEvent) => void;
  onDelete: (campaign: CampaignRow, e: React.MouseEvent) => void;
}

function CampaignCard({ campaign, onEdit, onDelete }: CampaignCardProps) {
  const navigate = useNavigate();
  const parsedDate = campaign.createdAt ? new Date(campaign.createdAt) : null;
  const formattedDate =
    parsedDate && !Number.isNaN(parsedDate.getTime())
      ? parsedDate.toLocaleDateString('ru-RU', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        })
      : '—';

  return (
    <Tooltip
      label={campaign.description}
      bg="var(--slate-800)"
      color="white"
      fontSize="12px"
      borderRadius="8px"
      p="10px 14px"
      maxW="320px"
      hasArrow
      placement="top"
      isDisabled={!campaign.description}
    >
      <Box
        className="campaigns-page__card"
        onClick={() => navigate(`/campaigns/${campaign.id}`)}
      >
        <Flex justify="space-between" align="flex-start" mb="4px">
          <Text className="campaigns-page__card-name">{campaign.name}</Text>
          <Menu isLazy placement="bottom-end">
            <MenuButton
              as={IconButton}
              aria-label="Действия с кампанией"
              icon={
                <Text fontSize="18px" lineHeight="1" color="var(--text-placeholder)">
                  ⋯
                </Text>
              }
              variant="ghost"
              size="sm"
              _hover={{
                color: 'var(--primary)',
                bg: 'var(--slate-50-alt)',
              }}
              onClick={(e: React.MouseEvent) => e.stopPropagation()}
            />
            <MenuList
              bg="white"
              border="1px solid"
              borderColor="brand.60"
              borderRadius="12px"
              boxShadow="0 4px 20px rgba(18, 35, 63, 0.08)"
              p="8px"
              minW="220px"
              zIndex={1000}
              onClick={(e: React.MouseEvent) => e.stopPropagation()}
            >
              <MenuItem
                borderRadius="8px"
                h="44px"
                px="12px"
                color="brand.800"
                fontSize="14px"
                fontWeight="500"
                bg="transparent"
                _hover={{ bg: 'var(--primary-bg)' }}
                _focus={{ bg: 'var(--primary-bg)' }}
                onClick={(e) => onEdit(campaign, e)}
              >
                <Flex mr="12px" align="center" justify="center" color="brand.800">
                  <EditIcon />
                </Flex>
                <Text fontSize="14px" fontWeight="500" color="brand.800">
                  Редактировать
                </Text>
              </MenuItem>
              <MenuItem
                borderRadius="8px"
                h="44px"
                px="12px"
                color="var(--error)"
                fontSize="14px"
                fontWeight="500"
                bg="transparent"
                _hover={{ bg: 'var(--primary-bg)' }}
                _focus={{ bg: 'var(--primary-bg)' }}
                onClick={(e) => onDelete(campaign, e)}
              >
                <Flex mr="12px" align="center" justify="center" color="var(--error)">
                  <Text fontSize="18px" lineHeight="1">🗑</Text>
                </Flex>
                <Text fontSize="14px" fontWeight="500" color="var(--error)">
                  Удалить
                </Text>
              </MenuItem>
            </MenuList>
          </Menu>
        </Flex>
        <Text className="campaigns-page__card-date">
          Создана: {formattedDate}
        </Text>

        <Flex className="campaigns-page__card-stats">
          <Box className="campaigns-page__card-stat">
            <Text className="campaigns-page__card-stat-label">Целевых URL</Text>
            <Text className="campaigns-page__card-stat-value">
              {campaign.linksCount}
            </Text>
          </Box>
          <Box className="campaigns-page__card-stat">
            <Text className="campaigns-page__card-stat-label">
              Коротких ссылок
            </Text>
            <Text className="campaigns-page__card-stat-value">
              {campaign.shortLinksCount ?? campaign.linksCount}
            </Text>
          </Box>
          <Box className="campaigns-page__card-stat">
            <Text className="campaigns-page__card-stat-label">Переходов</Text>
            <Text className="campaigns-page__card-stat-value">
              {campaign.totalClicks.toLocaleString('ru-RU')}
            </Text>
          </Box>
        </Flex>
      </Box>
    </Tooltip>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────

interface EmptyStateProps {
  onCreate: () => void;
}

function EmptyState({ onCreate }: EmptyStateProps) {
  const features = [
    {
      icon: <LinkIcon />,
      title: 'Ссылки в кампаниях',
      desc: 'Структурируйте аналитику по каналам: Telegram, VK, блогеры, полиграфия, маркетплейсы',
    },
    {
      icon: <EditIcon />,
      title: 'UTM-конструктор',
      desc: 'Редактируйте ссылки, добавляйте UTM-метки и сохраняйте их в личном кабинете',
    },
    {
      icon: <InfoOutlineIcon />,
      title: 'Аналитика по кампании',
      desc: 'Общие и уникальные переходы, динамика кликов по дням и по часам',
    },
    {
      icon: <DownloadIcon />,
      title: 'Выгрузка отчета в CSV и Excel',
      desc: 'Таблица кликов за выбранный период',
    },
  ];

  return (
    <>
      <Box className="campaigns-page__empty-card">
        <Box className="campaigns-page__empty-icon">
          <InfoOutlineIcon />
        </Box>
        <Text className="campaigns-page__empty-title">
          Здесь появится список ваших кампаний
        </Text>
        <Text className="campaigns-page__empty-desc">
          Кампания объединяет ссылки одной акции по внешним каналам: Telegram,
          VK, блогеры, маркетплейсы, печатная полиграфия. Ссылки создаются с
          UTM-метками, а статистика собирается в общий дашборд.
        </Text>
        <Button
          bg="var(--primary)"
          color="white"
          fontSize="14px"
          fontWeight={600}
          borderRadius="10px"
          px="24px"
          _hover={{ bg: 'var(--btn-hover)' }}
          _active={{ bg: 'var(--text-link)' }}
          onClick={onCreate}
        >
          Создать первую кампанию
        </Button>
      </Box>

      <Box className="campaigns-page__features-section">
        <Heading className="campaigns-page__features-title">
          Больше возможностей <span>для вашего маркетинга</span>
        </Heading>
        <Text className="campaigns-page__features-subtitle">
          Объединяйте ссылки в рекламные кампании, привязывайте UTM-метки и
          оценивайте эффективность каждого канала.
        </Text>

        <Box className="campaigns-page__features-grid">
          {features.map((f) => (
            <Box key={f.title} className="campaigns-page__feature-card">
              <Box className="campaigns-page__feature-icon">{f.icon}</Box>
              <Box>
                <Text className="campaigns-page__feature-name">{f.title}</Text>
                <Text className="campaigns-page__feature-desc">{f.desc}</Text>
              </Box>
            </Box>
          ))}
        </Box>
      </Box>
    </>
  );
}

// ─── Error State ──────────────────────────────────────────────────────────────

interface ErrorStateProps {
  onRetry: () => void;
}

function ErrorState({ onRetry }: ErrorStateProps) {
  return (
    <Box className="campaigns-page__empty-card">
      <Box className="campaigns-page__error-icon">
        <InfoOutlineIcon />
      </Box>
      <Text className="campaigns-page__empty-title">
        Не удалось загрузить список кампаний
      </Text>
      <Text className="campaigns-page__empty-desc">
        Проверьте соединение и повторите. Ничего не потеряется.
      </Text>
      <Button
        bg="var(--primary)"
        color="white"
        fontSize="14px"
        fontWeight={600}
        borderRadius="10px"
        px="24px"
        _hover={{ bg: 'var(--btn-hover)' }}
        _active={{ bg: 'var(--text-link)' }}
        onClick={onRetry}
      >
        Повторить
      </Button>
    </Box>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function CampaignsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { limits, refreshLimits } = useAuth();
  const apiConfigured = isApiConfigured();
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);
  const [searchText, setSearchText] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [editTarget, setEditTarget] = useState<CampaignRow | null>(null);
  const [isLimitModalOpen, setIsLimitModalOpen] = useState(false);
  const [pageState, setPageState] = useState<PageState>(() =>
    apiConfigured ? 'loading' : 'empty'
  );
  const { isOpen, onOpen, onClose } = useDisclosure();

  const enrichCampaignsWithStats = useCallback(
    async (items: CampaignRow[]): Promise<CampaignRow[]> => {
      if (items.length === 0) return items;
      const results = await Promise.allSettled(
        items.map(async (item) => {
          const [statsRes, linksRes] = await Promise.allSettled([
            fetchCampaignStatistics(item.id),
            fetchCampaignLinksSummary(item.id),
          ]);
          const stats = statsRes.status === 'fulfilled' ? statsRes.value : null;
          const linksSummary =
            linksRes.status === 'fulfilled' ? linksRes.value : null;
          return { stats, linksSummary };
        }),
      );
      return items.map((item, index) => {
        const res = results[index];
        if (res?.status !== 'fulfilled') return item;
        const { stats, linksSummary } = res.value;

        const shortLinksCount =
          linksSummary?.shortLinksCount ??
          stats?.linksCount ??
          item.shortLinksCount ??
          item.linksCount ??
          0;

        const targetUrlsCount =
          linksSummary?.targetUrlsCount ??
          (item.linksCount > 0 ? item.linksCount : shortLinksCount);

        const totalClicks = stats?.total ?? item.totalClicks ?? 0;

        return {
          ...item,
          linksCount: targetUrlsCount,
          shortLinksCount,
          totalClicks,
        };
      });
    },
    [],
  );

  // Загрузка кампаний из API с периодическим обновлением статистики
  useEffect(() => {
    if (!apiConfigured) return;
    let cancelled = false;

    const loadCampaigns = async (isInitial = false) => {
      try {
        const data = await fetchCampaigns();
        if (cancelled) return;
        if (isInitial) {
          setCampaigns(data);
          setPageState(data.length > 0 ? 'has-data' : 'empty');
        }
        const enriched = await enrichCampaignsWithStats(data);
        if (!cancelled) {
          setCampaigns(enriched);
          if (isInitial) {
            setPageState(data.length > 0 ? 'has-data' : 'empty');
          } else if (data.length > 0) {
            setPageState((prev) => (prev === 'empty' ? 'has-data' : prev));
          }
        }
      } catch (err) {
        if (!cancelled && isInitial) {
          setPageState('error');
          toast({
            title: `Не удалось загрузить кампании: ${(err as Error).message}`,
            status: 'error',
            duration: 4000,
            isClosable: true,
          });
        }
      }
    };

    loadCampaigns(true);

    const intervalId = window.setInterval(() => {
      loadCampaigns(false);
    }, STATS_REFRESH_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [apiConfigured, enrichCampaignsWithStats, toast]);

  const filtered = campaigns.filter((c) => {
    const q = searchText.toLowerCase();
    return (
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paged = filtered.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE,
  );

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchText(e.target.value);
    setCurrentPage(1);
  };

  const handleEdit = useCallback(
    (campaign: CampaignRow, e: React.MouseEvent) => {
      e.stopPropagation();
      setEditTarget(campaign);
      onOpen();
    },
    [onOpen],
  );

  const handleDelete = useCallback(
    async (campaign: CampaignRow, e: React.MouseEvent) => {
      e.stopPropagation();
      if (!window.confirm(`Удалить кампанию «${campaign.name}»?`)) return;
      try {
        await deleteCampaign(campaign.id);
        setCampaigns((prev) => prev.filter((c) => c.id !== campaign.id));
        toast({
          title: 'Кампания удалена',
          status: 'success',
          duration: 4000,
          isClosable: true,
        });
      } catch (err) {
        toast({
          title: `Не удалось удалить кампанию: ${(err as Error).message}`,
          status: 'error',
          duration: 4000,
          isClosable: true,
        });
      }
    },
    [toast],
  );

  const handleSave = async (updated: CampaignRow) => {
    const isNew = !editTarget;

    if (apiConfigured) {
      try {
        if (isNew) {
          const created = await createCampaign({
            name: updated.name,
            description: updated.description,
          });
          setCampaigns((prev) => [created, ...prev]);
          void refreshLimits?.();
          navigate(`/campaigns/${created.id}`);
        } else {
          await updateCampaign(updated.id, {
            name: updated.name,
            description: updated.description,
          });
          setCampaigns((prev) =>
            prev.map((c) => (c.id === updated.id ? updated : c)),
          );
        }
      } catch (err) {
        toast({
          title: `Не удалось сохранить кампанию: ${(err as Error).message}`,
          status: 'error',
          duration: 4000,
          isClosable: true,
        });
      }
      return;
    }

    const exists = campaigns.some((c) => c.id === updated.id);
    const nextCampaigns = exists
      ? campaigns.map((c) => (c.id === updated.id ? updated : c))
      : [updated, ...campaigns];

    setCampaigns(nextCampaigns);
    setPageState('has-data');

    if (isNew) {
      navigate(`/campaigns/${updated.id}`);
    }
  };

  const handleCreate = () => {
    if (limits?.campaigns.isReached) {
      setIsLimitModalOpen(true);
      return;
    }
    setEditTarget(null);
    onOpen();
  };

  const handleRetry = () => {
    if (!apiConfigured) {
      setPageState('empty');
      return;
    }
    setPageState('loading');
    fetchCampaigns()
      .then(async (data) => {
        setCampaigns(data);
        setPageState(data.length > 0 ? 'has-data' : 'empty');
        const enriched = await enrichCampaignsWithStats(data);
        setCampaigns(enriched);
      })
      .catch(() => setPageState('error'));
  };

  // Pagination
  const paginationPages: (number | '...')[] = [];
  if (totalPages <= 5) {
    for (let i = 1; i <= totalPages; i++) paginationPages.push(i);
  } else {
    paginationPages.push(1);
    if (safePage > 3) paginationPages.push('...');
    for (
      let i = Math.max(2, safePage - 1);
      i <= Math.min(totalPages - 1, safePage + 1);
      i++
    )
      paginationPages.push(i);
    if (safePage < totalPages - 2) paginationPages.push('...');
    paginationPages.push(totalPages);
  }

  // ─── Render content based on state ───────────────────────────────────────
  const renderContent = () => {
    if (pageState === 'loading') {
      return (
        <Flex
          minH="300px"
          justifyContent="center"
          alignItems="center"
          data-testid="campaigns-loading"
        >
          <SpinnerLoader />
        </Flex>
      );
    }

    if (pageState === 'error') {
      return <ErrorState onRetry={handleRetry} />;
    }

    if (pageState === 'empty') {
      return <EmptyState onCreate={handleCreate} />;
    }

    // has-data state
    return (
      <>
        {/* Toolbar */}
        <Flex className="campaigns-page__toolbar">
          <Box className="campaigns-page__search-wrapper">
            <InputGroup size="md">
              <InputLeftElement pointerEvents="none" h="42px">
                <SearchIcon color="var(--text-placeholder)" />
              </InputLeftElement>
              <Input
                value={searchText}
                onChange={handleSearchChange}
                placeholder="Поиск по названию"
                bg="white"
                borderColor="var(--slate-200)"
                borderRadius="10px"
                h="42px"
                fontSize="14px"
                _hover={{ borderColor: 'var(--btn-outline)' }}
                _focus={{
                  borderColor: 'var(--primary)',
                  boxShadow: '0 0 0 1px var(--primary)',
                }}
                _placeholder={{ color: 'var(--text-placeholder)' }}
              />
            </InputGroup>
          </Box>

          <Box flex={1} />

          {limits && (
            <Text
              fontSize="13px"
              fontWeight={500}
              color={
                limits.campaigns.isReached
                  ? 'var(--error)'
                  : limits.campaigns.remaining === 1 && limits.campaigns.used > 0
                    ? '#b45309'
                    : 'var(--text-secondary)'
              }
              mr={2}
            >
              Кампании: {limits.campaigns.used} / {limits.campaigns.max}
            </Text>
          )}

          <Button
            bg="var(--primary)"
            color="white"
            fontSize="14px"
            fontWeight={600}
            borderRadius="10px"
            px="20px"
            h="42px"
            _hover={{ bg: 'var(--btn-hover)' }}
            _active={{ bg: 'var(--text-link)' }}
            rightIcon={<Text fontSize="18px" lineHeight="1">+</Text>}
            onClick={handleCreate}
          >
            Создать кампанию
          </Button>
        </Flex>

        {/* Cards Grid */}
        {paged.length === 0 ? (
          <Box className="campaigns-page__empty-card">
            <Text className="campaigns-page__empty-title">
              Ничего не найдено
            </Text>
            <Text className="campaigns-page__empty-desc">
              Попробуйте изменить параметры поиска.
            </Text>
            <Button
              variant="outline"
              color="var(--primary)"
              borderColor="var(--btn-outline)"
              borderRadius="10px"
              fontSize="14px"
              fontWeight={500}
              _hover={{ bg: 'var(--slate-50-alt)' }}
              onClick={() => {
                setSearchText('');
                setCurrentPage(1);
              }}
            >
              Сбросить поиск
            </Button>
          </Box>
        ) : (
          <>
            <Box className="campaigns-page__grid">
              {paged.map((campaign) => (
                <CampaignCard
                  key={campaign.id}
                  campaign={campaign}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                />
              ))}
            </Box>

            {/* Pagination */}
            {filtered.length > 0 && (
              <Flex className="campaigns-page__pagination">
                <IconButton
                  aria-label="Prev page"
                  icon={<ChevronLeftIcon />}
                  size="sm"
                  variant="ghost"
                  color="var(--primary)"
                  isDisabled={safePage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                />
                {paginationPages.map((p, i) =>
                  p === '...' ? (
                    <Text
                      key={`dots-${i}`}
                      color="var(--text-placeholder)"
                      fontSize="14px"
                      px="4px"
                    >
                      …
                    </Text>
                  ) : (
                    <Button
                      key={p}
                      size="sm"
                      variant={safePage === p ? 'solid' : 'ghost'}
                      bg={safePage === p ? 'var(--primary)' : 'transparent'}
                      color={safePage === p ? 'white' : 'var(--text-secondary)'}
                      borderRadius="8px"
                      fontSize="14px"
                      fontWeight={safePage === p ? 600 : 400}
                      minW="36px"
                      _hover={{
                        bg: safePage === p ? 'var(--btn-hover)' : 'var(--slate-50-alt)',
                      }}
                      onClick={() => setCurrentPage(p as number)}
                    >
                      {p}
                    </Button>
                  ),
                )}
                <IconButton
                  aria-label="Next page"
                  icon={<ChevronRightIcon />}
                  size="sm"
                  variant="ghost"
                  color="var(--primary)"
                  isDisabled={safePage === totalPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                />
              </Flex>
            )}
          </>
        )}
      </>
    );
  };

  return (
    <Box className="campaigns-page">
      <Box className="campaigns-page__container">
        <Heading className="campaigns-page__subtitle">Список кампаний</Heading>
        {renderContent()}
      </Box>

      {/* Edit / Create Modal */}
      {isOpen && (
        <EditCampaignModal
          key={editTarget ? editTarget.id : 'new'}
          campaign={editTarget}
          isOpen={isOpen}
          onClose={onClose}
          onSave={handleSave}
        />
      )}

      {/* Limit Exceeded Modal */}
      <LimitExceededModal
        isOpen={isLimitModalOpen}
        onClose={() => setIsLimitModalOpen(false)}
        resource="campaigns"
        limit={limits?.campaigns.max}
        used={limits?.campaigns.used}
      />
    </Box>
  );
}
